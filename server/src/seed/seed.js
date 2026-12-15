/**
 * Seeds a demo store: users, suppliers, products and ~6 weeks of sales
 * with a consistent stock ledger. Run: npm run seed
 * WARNING: clears existing StockPilot data.
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Supplier } from '../models/Supplier.js';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { StockMovement } from '../models/StockMovement.js';
import { Counter } from '../models/Counter.js';
import { computeInvoice, invoiceNumber } from '../lib/inventory.js';

// Deterministic pseudo-random numbers so every seed produces the same data.
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260615);
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const suppliers = [
  { name: 'Metro Beverages Distribution', contactName: 'Faisal Ahmed', phone: '+92 300 1112233', email: 'orders@metrobev.example', address: 'Plot 14, SITE Area, Karachi' },
  { name: 'Crunch Foods Pvt Ltd', contactName: 'Nadia Hussain', phone: '+92 321 4455667', email: 'sales@crunchfoods.example', address: 'Sundar Industrial Estate, Lahore' },
  { name: 'CleanHome Supplies', contactName: 'Imran Siddiqui', phone: '+92 333 7788990', email: 'imran@cleanhome.example', address: 'I-9 Industrial Area, Islamabad' },
  { name: 'FreshCare Personal Products', contactName: 'Saima Akhtar', phone: '+92 345 2233445', email: 'saima@freshcare.example', address: 'Korangi Industrial Area, Karachi' },
  { name: 'PaperWorks Stationers', contactName: 'Kamran Butt', phone: '+92 301 9988776', email: 'kamran@paperworks.example', address: 'Urdu Bazaar, Lahore' },
];

// [name, sku, category, unit, cost, price, reorderLevel, supplierIndex, popularity 1-5]
const catalog = [
  ['Mineral Water 1.5L', 'BEV-WTR-15', 'Beverages', 'bottle', 70, 100, 40, 0, 5],
  ['Cola 1.5L', 'BEV-COL-15', 'Beverages', 'bottle', 165, 210, 24, 0, 4],
  ['Orange Juice 1L', 'BEV-OJ-1', 'Beverages', 'pack', 290, 360, 15, 0, 3],
  ['Green Tea (25 bags)', 'BEV-GT-25', 'Beverages', 'box', 260, 340, 10, 0, 2],
  ['Instant Coffee 100g', 'BEV-COF-100', 'Beverages', 'jar', 780, 950, 8, 0, 2],
  ['Energy Drink 250ml', 'BEV-ENR-250', 'Beverages', 'can', 180, 240, 24, 0, 3],
  ['Salted Potato Chips 70g', 'SNK-CHP-70', 'Snacks', 'pack', 75, 100, 30, 1, 5],
  ['Chocolate Bar 45g', 'SNK-CHO-45', 'Snacks', 'pcs', 110, 150, 30, 1, 4],
  ['Digestive Biscuits', 'SNK-BIS-DIG', 'Snacks', 'pack', 140, 190, 20, 1, 3],
  ['Mixed Nuts 200g', 'SNK-NUT-200', 'Snacks', 'pack', 520, 680, 8, 1, 2],
  ['Salted Popcorn 50g', 'SNK-POP-50', 'Snacks', 'pack', 60, 90, 20, 1, 3],
  ['Dishwashing Liquid 500ml', 'HH-DSH-500', 'Household', 'bottle', 230, 299, 12, 2, 3],
  ['Laundry Detergent 1kg', 'HH-LDR-1KG', 'Household', 'pack', 520, 650, 10, 2, 3],
  ['Floor Cleaner 1L', 'HH-FLR-1L', 'Household', 'bottle', 340, 430, 8, 2, 2],
  ['Tissue Box (150 sheets)', 'HH-TIS-150', 'Household', 'box', 150, 210, 20, 2, 3],
  ['Garbage Bags (30 pcs)', 'HH-GRB-30', 'Household', 'roll', 210, 280, 10, 2, 2],
  ['Shampoo 360ml', 'PC-SHP-360', 'Personal Care', 'bottle', 610, 760, 8, 3, 2],
  ['Bath Soap (Pack of 3)', 'PC-SOP-3', 'Personal Care', 'pack', 290, 375, 12, 3, 3],
  ['Toothpaste 150g', 'PC-TPS-150', 'Personal Care', 'tube', 240, 315, 12, 3, 3],
  ['Hand Sanitiser 250ml', 'PC-SAN-250', 'Personal Care', 'bottle', 260, 350, 10, 3, 2],
  ['A4 Copy Paper (500 sheets)', 'ST-A4-500', 'Stationery', 'ream', 1350, 1650, 6, 4, 2],
  ['Ballpoint Pens (10 pack)', 'ST-PEN-10', 'Stationery', 'pack', 180, 250, 10, 4, 3],
  ['Spiral Notebook A5', 'ST-NB-A5', 'Stationery', 'pcs', 120, 170, 15, 4, 3],
  ['Sticky Notes 3x3', 'ST-STK-33', 'Stationery', 'pad', 95, 140, 10, 4, 2],
];
// These are left without restocking so the demo shows low / out-of-stock alerts.
const NO_RESTOCK = new Set(['BEV-COF-100', 'SNK-NUT-200', 'PC-SHP-360', 'ST-A4-500', 'HH-FLR-1L']);

const DAYS = 45;

async function seed() {
  await connectDB();
  await Promise.all([User.deleteMany({}), Supplier.deleteMany({}), Product.deleteMany({}), Sale.deleteMany({}), StockMovement.deleteMany({}), Counter.deleteMany({})]);

  const [admin, staff, staff2] = await User.create([
    { name: 'Areeba Siddiqui', email: 'admin@stockpilot.dev', password: 'Admin@12345', role: 'admin', phone: '+92 300 0000001' },
    { name: 'Hamza Ali', email: 'staff@stockpilot.dev', password: 'Staff@1234', role: 'staff', phone: '+92 300 0000002' },
    { name: 'Zainab Noor', email: 'zainab@stockpilot.dev', password: 'Staff@1234', role: 'staff' },
  ]);
  const cashiers = [admin, staff, staff, staff2, staff2];
  const sups = await Supplier.create(suppliers);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayAt = (offset, h, m) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset, h, m, int(0, 59));

  const products = catalog.map(([name, sku, category, unit, costPrice, salePrice, reorderLevel, s, pop]) => ({
    doc: new Product({ name, sku, category, unit, costPrice, salePrice, reorderLevel, supplier: sups[s]._id, stock: 0 }),
    pop,
  }));
  const movements = [];
  const sales = [];
  const stock = new Map();
  const move = (p, type, qty, at, extra = {}) => {
    const next = (stock.get(p.sku) || 0) + qty;
    stock.set(p.sku, next);
    movements.push({ _id: new mongoose.Types.ObjectId(), product: p._id, type, qty, stockAfter: next, createdAt: at, ...extra });
  };

  // Opening stock delivered before the sales period.
  for (const { doc, pop } of products) {
    const qty = NO_RESTOCK.has(doc.sku) ? doc.reorderLevel * 2 + int(2, 6) : doc.reorderLevel * 3 + pop * int(8, 14);
    move(doc, 'purchase', qty, dayAt(DAYS + 1, 9, 30), { unitCost: doc.costPrice, reference: `PO-OPEN-${doc.sku}`, note: 'Opening stock', user: admin._id });
  }

  const weighted = products.flatMap((p) => Array(p.pop).fill(p.doc));
  let seq = 0;
  for (let offset = DAYS; offset >= 0; offset--) {
    const weekday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset).getDay();
    const count = int(6, 12) + (weekday === 5 || weekday === 6 ? 4 : 0);
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
    const times = Array.from({ length: count }, () => int(10 * 60, 21 * 60 + 30))
      .filter((t) => offset > 0 || t < nowMinutes) // nothing in the future
      .sort((a, b) => a - b);

    // Morning restock of anything at or below its reorder level (except the demo low-stock items).
    for (const { doc } of products) {
      if (!NO_RESTOCK.has(doc.sku) && stock.get(doc.sku) <= doc.reorderLevel && rand() < 0.7 && offset > 0) {
        move(doc, 'purchase', doc.reorderLevel * 3, dayAt(offset, 9, int(0, 45)), { unitCost: doc.costPrice, reference: `PO-${1000 + movements.length}`, user: admin._id });
      }
    }

    for (const t of times) {
      const at = dayAt(offset, Math.floor(t / 60), t % 60);
      const lines = new Map();
      for (let i = 0, n = int(1, 4); i < n; i++) {
        const p = pick(weighted);
        const want = int(1, p.unit === 'ream' ? 1 : 3);
        const have = stock.get(p.sku) - (lines.get(p.sku)?.qty || 0);
        if (have >= want) lines.set(p.sku, { p, qty: (lines.get(p.sku)?.qty || 0) + want });
      }
      if (!lines.size) continue;
      const discountPct = rand() < 0.12 ? pick([5, 10]) : 0;
      const inv = computeInvoice(
        [...lines.values()].map(({ p, qty }) => ({ product: p._id, name: p.name, sku: p.sku, qty, price: p.salePrice, cost: p.costPrice })),
        { discountPct, taxRate: env.taxRate },
      );
      const paymentMethod = rand() < 0.6 ? 'cash' : rand() < 0.75 ? 'card' : 'bank';
      const sale = new Sale({
        ...inv,
        invoiceNo: invoiceNumber(++seq, at),
        paymentMethod,
        amountTendered: paymentMethod === 'cash' ? Math.ceil(inv.total / 500) * 500 : undefined,
        customerName: rand() < 0.25 ? pick(['Ali Raza', 'Maryam Javed', 'Omar Farooq', 'Sadia Khan', 'Bilal Ahmed']) : undefined,
        cashier: pick(cashiers)._id,
      });
      const doc = { ...sale.toObject(), createdAt: at, updatedAt: at };
      for (const l of inv.items) move(products.find((x) => x.doc.sku === l.sku).doc, 'sale', -l.qty, at, { reference: doc.invoiceNo, sale: doc._id, user: doc.cashier });

      // A couple of voided sales, so the audit trail has examples.
      if (seq % 97 === 0) {
        doc.status = 'voided';
        doc.voidReason = 'Customer changed their mind';
        doc.voidedBy = admin._id;
        doc.voidedAt = new Date(at.getTime() + 5 * 60_000);
        for (const l of inv.items) move(products.find((x) => x.doc.sku === l.sku).doc, 'void', l.qty, doc.voidedAt, { reference: doc.invoiceNo, sale: doc._id, note: 'Voided: Customer changed their mind', user: admin._id });
      }
      sales.push(doc);
    }
  }

  // One stock-count correction, as an example of a manual adjustment.
  const tissue = products.find((p) => p.doc.sku === 'HH-TIS-150').doc;
  move(tissue, 'adjustment', -2, dayAt(3, 20, 15), { note: 'Damaged in storage (stock count)', user: admin._id });

  for (const { doc } of products) doc.stock = stock.get(doc.sku);
  await Product.insertMany(products.map((p) => p.doc));
  // Raw inserts keep the historical createdAt timestamps.
  await Sale.collection.insertMany(sales);
  await StockMovement.collection.insertMany(movements.map((m) => ({ ...m, createdAt: m.createdAt })));
  await Counter.create({ _id: 'invoice', seq });

  console.log(`✔ Seeded ${products.length} products, ${sups.length} suppliers, ${sales.length} sales, ${movements.length} stock movements`);
  console.log('  Admin: admin@stockpilot.dev / Admin@12345');
  console.log('  Staff: staff@stockpilot.dev / Staff@1234');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('✖ Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
