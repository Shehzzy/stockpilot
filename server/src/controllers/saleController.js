import { z } from 'zod';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { Counter } from '../models/Counter.js';
import { StockMovement } from '../models/StockMovement.js';
import { ApiError, notFound, badRequest } from '../utils/ApiError.js';
import { parsePagination, paginated, escapeRegex } from '../utils/pagination.js';
import { computeInvoice, invoiceNumber, MAX_DISCOUNT_PCT, dateRange } from '../lib/inventory.js';
import { revertStock, changeStock } from '../services/stock.js';
import { env } from '../config/env.js';

export const saleSchema = z.object({
  items: z
    .array(z.object({ product: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid product'), qty: z.coerce.number().int().min(1).max(10000) }))
    .min(1, 'Add at least one item')
    .max(100, 'Too many lines in one sale'),
  discountPct: z.coerce.number().min(0).max(MAX_DISCOUNT_PCT, `Max discount is ${MAX_DISCOUNT_PCT}%`).default(0),
  paymentMethod: z.enum(['cash', 'card', 'bank']).default('cash'),
  amountTendered: z.coerce.number().min(0).optional(),
  customerName: z.string().trim().max(80).optional(),
  customerPhone: z.string().trim().max(30).optional(),
});

export const voidSchema = z.object({ reason: z.string().trim().min(3, 'Give a reason').max(300) });

export async function createSale(req, res) {
  const { items, discountPct, paymentMethod, amountTendered, customerName, customerPhone } = req.body;

  // Merge duplicate lines so the same product is reserved once.
  const qtyById = new Map();
  for (const it of items) qtyById.set(it.product, (qtyById.get(it.product) || 0) + it.qty);

  const products = await Product.find({ _id: { $in: [...qtyById.keys()] }, active: true }).lean();
  if (products.length !== qtyById.size) throw badRequest('One or more products are unavailable. Refresh and try again.');

  // Prices and costs always come from the database, never from the client.
  const invoice = computeInvoice(
    products.map((p) => ({ product: p._id, name: p.name, sku: p.sku, qty: qtyById.get(String(p._id)), price: p.salePrice, cost: p.costPrice })),
    { discountPct, taxRate: env.taxRate },
  );
  if (paymentMethod === 'cash' && amountTendered !== undefined && amountTendered < invoice.total) {
    throw badRequest('Cash received is less than the total', { amountTendered: 'Less than the total due' });
  }

  // Reserve stock atomically, line by line. If any line fails, undo the ones already taken.
  const taken = [];
  const after = new Map();
  for (const line of invoice.items) {
    const updated = await Product.findOneAndUpdate({ _id: line.product, stock: { $gte: line.qty } }, { $inc: { stock: -line.qty } }, { new: true }).select('stock');
    if (!updated) {
      await revertStock(taken);
      const current = await Product.findById(line.product).select('stock');
      throw new ApiError(409, `Only ${current?.stock ?? 0} × ${line.name} left in stock`);
    }
    taken.push({ productId: line.product, delta: -line.qty });
    after.set(String(line.product), updated.stock);
  }

  let sale;
  try {
    const seq = await Counter.next('invoice');
    sale = await Sale.create({ ...invoice, invoiceNo: invoiceNumber(seq), paymentMethod, amountTendered, customerName, customerPhone, cashier: req.user._id });
  } catch (err) {
    await revertStock(taken);
    throw err;
  }

  await StockMovement.insertMany(
    invoice.items.map((l) => ({ product: l.product, type: 'sale', qty: -l.qty, stockAfter: after.get(String(l.product)), reference: sale.invoiceNo, sale: sale._id, user: req.user._id })),
  );
  res.status(201).json({ sale });
}

export async function listSales(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
  const filter = {};
  if (req.query.from || req.query.to) {
    try {
      const { start, end } = dateRange(req.query);
      filter.createdAt = { $gte: start, $lte: end };
    } catch (e) {
      throw badRequest(e.message);
    }
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.query.payment) filter.paymentMethod = req.query.payment;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ invoiceNo: rx }, { customerName: rx }, { customerPhone: rx }];
  }
  // Staff see only the sales they rang up; admins see everything.
  if (req.user.role !== 'admin') filter.cashier = req.user._id;
  else if (req.query.cashier && /^[a-f\d]{24}$/i.test(req.query.cashier)) filter.cashier = req.query.cashier;

  const [items, total] = await Promise.all([
    Sale.find(filter).populate('cashier', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit).select('-items.cost -cost -profit').lean(),
    Sale.countDocuments(filter),
  ]);
  res.json(paginated(items, total, page, limit));
}

export async function getSale(req, res) {
  const sale = await Sale.findById(req.params.id).populate('cashier', 'name').populate('voidedBy', 'name').lean();
  if (!sale) throw notFound('Sale');
  if (req.user.role !== 'admin' && String(sale.cashier?._id) !== String(req.user._id)) throw notFound('Sale');
  if (req.user.role !== 'admin') {
    delete sale.cost;
    delete sale.profit;
    sale.items = sale.items.map(({ cost: _c, ...rest }) => rest);
  }
  res.json({ sale, store: { name: env.storeName } });
}

export async function voidSale(req, res) {
  // Flip the status atomically first so a sale can never be voided (and restocked) twice.
  const sale = await Sale.findOneAndUpdate(
    { _id: req.params.id, status: 'completed' },
    { status: 'voided', voidReason: req.body.reason, voidedBy: req.user._id, voidedAt: new Date() },
    { new: true },
  );
  if (!sale) {
    const exists = await Sale.exists({ _id: req.params.id });
    if (!exists) throw notFound('Sale');
    throw badRequest('This sale has already been voided');
  }
  for (const line of sale.items) {
    await changeStock({ productId: line.product, delta: line.qty, type: 'void', reference: sale.invoiceNo, note: `Voided: ${req.body.reason}`, sale: sale._id, user: req.user._id });
  }
  res.json({ sale });
}
