import { z } from 'zod';
import { Supplier } from '../models/Supplier.js';
import { Product } from '../models/Product.js';
import { notFound } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/pagination.js';

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Enter the supplier name').max(120),
  contactName: z.string().trim().max(80).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z.union([z.string().trim().toLowerCase().email('Enter a valid email'), z.literal('')]).optional(),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  active: z.boolean().optional(),
});

export async function listSuppliers(req, res) {
  const filter = {};
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q.trim()), 'i');
  if (req.query.active !== 'all') filter.active = true;
  const [suppliers, counts] = await Promise.all([
    Supplier.find(filter).sort({ name: 1 }).lean(),
    Product.aggregate([
      { $match: { active: true, supplier: { $ne: null } } },
      { $group: { _id: '$supplier', products: { $sum: 1 }, low: { $sum: { $cond: [{ $lte: ['$stock', '$reorderLevel'] }, 1, 0] } }, value: { $sum: { $multiply: ['$stock', '$costPrice'] } } } },
    ]),
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c]));
  res.json({ suppliers: suppliers.map((s) => ({ ...s, products: byId.get(String(s._id))?.products || 0, lowStock: byId.get(String(s._id))?.low || 0, stockValue: byId.get(String(s._id))?.value || 0 })) });
}

export async function createSupplier(req, res) {
  res.status(201).json({ supplier: await Supplier.create(req.body) });
}

export async function updateSupplier(req, res) {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!supplier) throw notFound('Supplier');
  res.json({ supplier });
}

export async function toggleSupplier(req, res) {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw notFound('Supplier');
  supplier.active = !supplier.active;
  await supplier.save();
  res.json({ supplier });
}
