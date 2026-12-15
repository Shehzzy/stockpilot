import { Sale } from '../models/Sale.js';
import { Product } from '../models/Product.js';
import { badRequest } from '../utils/ApiError.js';
import { dateRange, dayKey, eachDay, round2, toCsv } from '../lib/inventory.js';

function range(query, days) {
  try {
    return dateRange(query, days);
  } catch (e) {
    throw badRequest(e.message);
  }
}

const TZ = () => process.env.TZ || 'UTC';

/** Sales, profit, trend, top products, payment split and inventory health for a date range. */
export async function summary(req, res) {
  const { start, end } = range(req.query, 30);
  const match = { status: 'completed', createdAt: { $gte: start, $lte: end } };
  const [totals, daily, top, payments, inv, cats, voided] = await Promise.all([
    Sale.aggregate([{ $match: match }, { $group: { _id: null, revenue: { $sum: '$total' }, tax: { $sum: '$tax' }, discount: { $sum: '$discount' }, cost: { $sum: '$cost' }, profit: { $sum: '$profit' }, sales: { $sum: 1 }, items: { $sum: '$itemCount' } } }]),
    Sale.aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ() } }, revenue: { $sum: '$total' }, profit: { $sum: '$profit' }, sales: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: match },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, sku: { $first: '$items.sku' }, qty: { $sum: '$items.qty' }, revenue: { $sum: '$items.lineTotal' }, profit: { $sum: { $subtract: ['$items.lineTotal', { $multiply: ['$items.cost', '$items.qty'] }] } } } },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]),
    Sale.aggregate([{ $match: match }, { $group: { _id: '$paymentMethod', total: { $sum: '$total' }, count: { $sum: 1 } } }]),
    Product.aggregate([
      { $match: { active: true } },
      { $group: { _id: null, products: { $sum: 1 }, units: { $sum: '$stock' }, costValue: { $sum: { $multiply: ['$stock', '$costPrice'] } }, retailValue: { $sum: { $multiply: ['$stock', '$salePrice'] } }, low: { $sum: { $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$reorderLevel'] }] }, 1, 0] } }, out: { $sum: { $cond: [{ $lte: ['$stock', 0] }, 1, 0] } } } },
    ]),
    Sale.aggregate([
      { $match: match },
      { $unwind: '$items' },
      { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'p', pipeline: [{ $project: { category: 1 } }] } },
      { $group: { _id: { $ifNull: [{ $first: '$p.category' }, 'Other'] }, revenue: { $sum: '$items.lineTotal' } } },
      { $sort: { revenue: -1 } },
    ]),
    Sale.countDocuments({ status: 'voided', createdAt: { $gte: start, $lte: end } }),
  ]);

  const t = totals[0] || { revenue: 0, tax: 0, discount: 0, cost: 0, profit: 0, sales: 0, items: 0 };
  const byDay = new Map(daily.map((d) => [d._id, d]));
  const netSales = t.revenue - t.tax;
  res.json({
    range: { from: dayKey(start), to: dayKey(end) },
    totals: {
      revenue: round2(t.revenue),
      tax: round2(t.tax),
      discount: round2(t.discount),
      cost: round2(t.cost),
      profit: round2(t.profit),
      margin: netSales > 0 ? round2((t.profit / netSales) * 100) : 0,
      sales: t.sales,
      items: t.items,
      avgSale: t.sales ? round2(t.revenue / t.sales) : 0,
      voided,
    },
    trend: eachDay(start, end).map((d) => ({ date: d, revenue: round2(byDay.get(d)?.revenue || 0), profit: round2(byDay.get(d)?.profit || 0), sales: byDay.get(d)?.sales || 0 })),
    topProducts: top.map((p) => ({ ...p, revenue: round2(p.revenue), profit: round2(p.profit) })),
    payments: payments.map((p) => ({ method: p._id, total: round2(p.total), count: p.count })),
    categories: cats.map((c) => ({ category: c._id, revenue: round2(c.revenue) })),
    inventory: inv[0] ? { ...inv[0], _id: undefined, costValue: round2(inv[0].costValue), retailValue: round2(inv[0].retailValue) } : { products: 0, units: 0, costValue: 0, retailValue: 0, low: 0, out: 0 },
  });
}

/** Dashboard: today vs yesterday, 14-day trend, items needing reorder, recent sales. */
export async function dashboard(req, res) {
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startYesterday.getDate() - 1);
  const { start, end } = dateRange({}, 14);
  const mine = req.user.role === 'admin' ? {} : { cashier: req.user._id };

  const dayTotals = (from, to) => Sale.aggregate([{ $match: { ...mine, status: 'completed', createdAt: { $gte: from, $lt: to } } }, { $group: { _id: null, revenue: { $sum: '$total' }, sales: { $sum: 1 }, items: { $sum: '$itemCount' } } }]);
  const [today, yesterday, daily, reorder, recent] = await Promise.all([
    dayTotals(startToday, new Date(startToday.getTime() + 86_400_000)),
    dayTotals(startYesterday, startToday),
    Sale.aggregate([{ $match: { ...mine, status: 'completed', createdAt: { $gte: start, $lte: end } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ() } }, revenue: { $sum: '$total' } } }]),
    Product.find({ active: true, $expr: { $lte: ['$stock', '$reorderLevel'] } }).select('name sku stock reorderLevel unit').sort({ stock: 1 }).limit(8).lean(),
    Sale.find({ ...mine }).populate('cashier', 'name').sort({ createdAt: -1 }).limit(6).select('invoiceNo total createdAt status paymentMethod cashier itemCount').lean(),
  ]);
  const zero = { revenue: 0, sales: 0, items: 0 };
  const byDay = new Map(daily.map((d) => [d._id, d.revenue]));
  res.json({
    scope: req.user.role === 'admin' ? 'store' : 'mine',
    today: today[0] || zero,
    yesterday: yesterday[0] || zero,
    trend: eachDay(start, end).map((d) => ({ date: d, revenue: round2(byDay.get(d) || 0) })),
    reorder,
    reorderCount: await Product.countDocuments({ active: true, $expr: { $lte: ['$stock', '$reorderLevel'] } }),
    recent,
  });
}

export async function salesCsv(req, res) {
  const { start, end } = range(req.query, 30);
  const sales = await Sale.find({ createdAt: { $gte: start, $lte: end } }).populate('cashier', 'name').sort({ createdAt: 1 }).lean();
  const csv = toCsv(sales, [
    { key: 'invoiceNo', label: 'Invoice' },
    { key: (s) => s.createdAt.toLocaleString('en-GB'), label: 'Date' },
    { key: 'status', label: 'Status' },
    { key: (s) => s.cashier?.name || '', label: 'Cashier' },
    { key: 'customerName', label: 'Customer' },
    { key: 'paymentMethod', label: 'Payment' },
    { key: 'itemCount', label: 'Items' },
    { key: 'subtotal', label: 'Subtotal' },
    { key: 'discount', label: 'Discount' },
    { key: 'tax', label: 'Tax' },
    { key: 'total', label: 'Total' },
    { key: 'cost', label: 'Cost' },
    { key: 'profit', label: 'Profit' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="sales-${dayKey(start)}-to-${dayKey(end)}.csv"`);
  res.send('﻿' + csv);
}
