import { z } from 'zod';
import { Product } from '../models/Product.js';
import { Supplier } from '../models/Supplier.js';
import { StockMovement } from '../models/StockMovement.js';
import { Sale } from '../models/Sale.js';
import { notFound, badRequest } from '../utils/ApiError.js';
import { parsePagination, paginated, escapeRegex } from '../utils/pagination.js';
import { signedQty, stockStatus, reorderQty, toCsv } from '../lib/inventory.js';
import { changeStock } from '../services/stock.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const money = z.coerce.number({ invalid_type_error: 'Enter a number' }).min(0, 'Cannot be negative').max(10_000_000);

export const productSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a product name').max(140),
    sku: z.string().trim().min(2, 'Enter a SKU').max(40).regex(/^[A-Za-z0-9-_]+$/, 'Letters, numbers, - and _ only'),
    barcode: z.string().trim().max(40).optional().or(z.literal('')),
    category: z.string().trim().min(2, 'Enter a category').max(60),
    unit: z.string().trim().min(1).max(20).default('pcs'),
    costPrice: money,
    salePrice: money,
    reorderLevel: z.coerce.number().int().min(0).max(100000).default(10),
    supplier: z.union([objectId, z.literal(''), z.null()]).optional(),
    openingStock: z.coerce.number().int().min(0).max(1_000_000).optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => v.salePrice >= v.costPrice, { message: 'Sale price is below cost', path: ['salePrice'] });

export const stockSchema = z.object({
  type: z.enum(['purchase', 'adjustment', 'return']),
  qty: z.coerce.number().int('Whole numbers only').refine((n) => n !== 0, 'Quantity cannot be zero').refine((n) => Math.abs(n) <= 1_000_000, 'Too large'),
  unitCost: money.optional(),
  reference: z.string().trim().max(60).optional(),
  note: z.string().trim().max(300).optional(),
});

function buildFilter(q) {
  const filter = { active: q.archived === 'true' ? false : true };
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q.trim()), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { barcode: rx }];
  }
  if (q.category) filter.category = q.category;
  if (q.supplier && /^[a-f\d]{24}$/i.test(q.supplier)) filter.supplier = q.supplier;
  if (q.stock === 'out') filter.stock = { $lte: 0 };
  if (q.stock === 'low') filter.$expr = { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$reorderLevel'] }] };
  if (q.stock === 'attention') filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
  return filter;
}

const SORTS = { name: { name: 1 }, stock: { stock: 1 }, '-stock': { stock: -1 }, '-updated': { updatedAt: -1 }, price: { salePrice: 1 }, '-price': { salePrice: -1 } };
const withStatus = (p) => ({ ...p, status: stockStatus(p.stock, p.reorderLevel) });

export async function listProducts(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
  const filter = buildFilter(req.query);
  const [items, total] = await Promise.all([
    Product.find(filter).populate('supplier', 'name').sort(SORTS[req.query.sort] || SORTS.name).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json(paginated(items.map(withStatus), total, page, limit));
}

export async function productMeta(_req, res) {
  const [categories, suppliers] = await Promise.all([
    Product.distinct('category', { active: true }),
    Supplier.find({ active: true }).select('name').sort('name').lean(),
  ]);
  res.json({ categories: categories.sort(), suppliers });
}

/** Lightweight search for the POS screen: in-stock, active products only. */
export async function posSearch(req, res) {
  const filter = { active: true };
  const q = (req.query.q || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { barcode: q }];
  }
  if (req.query.category) filter.category = req.query.category;
  const items = await Product.find(filter).select('name sku barcode category unit salePrice stock reorderLevel').sort({ name: 1 }).limit(60).lean();
  res.json({ items: items.map(withStatus) });
}

export async function getProduct(req, res) {
  const product = await Product.findById(req.params.id).populate('supplier', 'name phone email').lean();
  if (!product) throw notFound('Product');
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [movements, sold] = await Promise.all([
    StockMovement.find({ product: product._id }).populate('user', 'name').sort({ createdAt: -1 }).limit(50).lean(),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: since }, 'items.product': product._id } },
      { $unwind: '$items' },
      { $match: { 'items.product': product._id } },
      { $group: { _id: null, qty: { $sum: '$items.qty' }, revenue: { $sum: '$items.lineTotal' } } },
    ]),
  ]);
  res.json({
    product: { ...withStatus(product), suggestedReorder: reorderQty(product.stock, product.reorderLevel) },
    movements,
    last30: sold[0] ? { qty: sold[0].qty, revenue: sold[0].revenue } : { qty: 0, revenue: 0 },
  });
}

export async function createProduct(req, res) {
  const { openingStock = 0, supplier, ...data } = req.body;
  const product = await Product.create({ ...data, supplier: supplier || undefined, stock: 0 });
  let result = product;
  if (openingStock > 0) {
    result = await changeStock({ productId: product._id, delta: openingStock, type: 'purchase', unitCost: data.costPrice, note: 'Opening stock', user: req.user._id });
  }
  res.status(201).json({ product: result });
}

export async function updateProduct(req, res) {
  // Stock is never edited directly here: it changes only through movements.
  const { openingStock: _ignored, supplier, ...data } = req.body;
  const product = await Product.findByIdAndUpdate(req.params.id, { ...data, supplier: supplier || null }, { new: true, runValidators: true });
  if (!product) throw notFound('Product');
  res.json({ product });
}

export async function archiveProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw notFound('Product');
  product.active = !product.active;
  await product.save();
  res.json({ product, message: product.active ? 'Product restored' : 'Product archived' });
}

export async function adjustStock(req, res) {
  const { type, qty, unitCost, reference, note } = req.body;
  if (type !== 'adjustment' && qty < 0) throw badRequest('Use a positive quantity', { qty: 'Use a positive quantity' });
  if (type === 'adjustment' && !note) throw badRequest('Give a reason for the adjustment', { note: 'Give a reason, e.g. damaged or stock count' });
  if (type === 'adjustment' && req.user.role !== 'admin') throw badRequest('Only an admin can make manual adjustments');
  const product = await changeStock({ productId: req.params.id, delta: signedQty(type, qty), type, user: req.user._id, unitCost: type === 'purchase' ? unitCost : undefined, reference, note });
  res.json({ product: withStatus(product.toObject()) });
}

export async function exportProductsCsv(_req, res) {
  const items = await Product.find({ active: true }).populate('supplier', 'name').sort({ category: 1, name: 1 }).lean();
  const csv = toCsv(items, [
    { key: 'sku', label: 'SKU' },
    { key: 'name', label: 'Product' },
    { key: 'category', label: 'Category' },
    { key: (p) => p.supplier?.name || '', label: 'Supplier' },
    { key: 'unit', label: 'Unit' },
    { key: 'stock', label: 'Stock' },
    { key: 'reorderLevel', label: 'Reorder level' },
    { key: (p) => stockStatus(p.stock, p.reorderLevel), label: 'Status' },
    { key: 'costPrice', label: 'Cost price' },
    { key: 'salePrice', label: 'Sale price' },
    { key: (p) => Math.round(p.stock * p.costPrice * 100) / 100, label: 'Stock value (cost)' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="inventory-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + csv);
}

export async function listMovements(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25, maxLimit: 100 });
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  if (req.query.product && /^[a-f\d]{24}$/i.test(req.query.product)) filter.product = req.query.product;
  const [items, total] = await Promise.all([
    StockMovement.find(filter).populate('product', 'name sku unit').populate('user', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    StockMovement.countDocuments(filter),
  ]);
  res.json(paginated(items, total, page, limit));
}
