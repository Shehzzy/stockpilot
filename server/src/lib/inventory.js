/**
 * Pure business rules for StockPilot: invoice maths, stock status,
 * invoice numbering, date ranges and CSV export. No database access,
 * so everything here is unit-tested in tests/inventory.test.js.
 */

export const MAX_DISCOUNT_PCT = 50;
export const MOVEMENT_TYPES = ['purchase', 'sale', 'adjustment', 'return', 'void'];

/** Rounds to 2 decimals without floating-point drift (1.005 -> 1.01). */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Totals for a sale.
 * @param {{price:number, qty:number, cost?:number}[]} lines  prices come from the database, never the client
 * @param {{discountPct?:number, taxRate?:number}} opts  discount applies before tax
 */
export function computeInvoice(lines, { discountPct = 0, taxRate = 0 } = {}) {
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('A sale needs at least one item');
  if (discountPct < 0 || discountPct > MAX_DISCOUNT_PCT) throw new Error(`Discount must be between 0 and ${MAX_DISCOUNT_PCT}%`);
  const items = lines.map((l) => {
    if (!Number.isInteger(l.qty) || l.qty < 1) throw new Error('Quantities must be whole numbers of at least 1');
    return { ...l, lineTotal: round2(l.price * l.qty) };
  });
  const subtotal = round2(items.reduce((s, l) => s + l.lineTotal, 0));
  const discount = round2((subtotal * discountPct) / 100);
  const taxable = round2(subtotal - discount);
  const tax = round2(taxable * taxRate);
  const total = round2(taxable + tax);
  const cost = round2(items.reduce((s, l) => s + (l.cost || 0) * l.qty, 0));
  return { items, subtotal, discount, discountPct, tax, taxRate, total, cost, profit: round2(taxable - cost), itemCount: items.reduce((s, l) => s + l.qty, 0) };
}

/** 'out' when nothing left, 'low' at or below the reorder level, otherwise 'ok'. */
export function stockStatus(stock, reorderLevel = 0) {
  if (stock <= 0) return 'out';
  if (stock <= reorderLevel) return 'low';
  return 'ok';
}

/** Suggested reorder quantity: enough to reach twice the reorder level. */
export function reorderQty(stock, reorderLevel) {
  return Math.max(0, reorderLevel * 2 - stock);
}

/** INV-2026-000042 */
export function invoiceNumber(seq, date = new Date()) {
  return `INV-${date.getFullYear()}-${String(seq).padStart(6, '0')}`;
}

/** Signed stock change for a movement type. Adjustments carry their own sign. */
export function signedQty(type, qty) {
  if (!MOVEMENT_TYPES.includes(type)) throw new Error(`Unknown movement type: ${type}`);
  if (!Number.isInteger(qty) || qty === 0) throw new Error('Quantity must be a non-zero whole number');
  if (type === 'adjustment') return qty;
  const abs = Math.abs(qty);
  return type === 'sale' ? -abs : abs;
}

/**
 * Parses ?from=YYYY-MM-DD&to=YYYY-MM-DD into Date bounds (local time, inclusive).
 * Defaults to the last `days` days.
 */
export function dateRange({ from, to } = {}, days = 30, now = new Date()) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const end = re.test(to || '') ? new Date(`${to}T23:59:59.999`) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const start = re.test(from || '') ? new Date(`${from}T00:00:00`) : new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new Error('Invalid date');
  if (start > end) throw new Error('"From" must be on or before "to"');
  if ((end - start) / 86_400_000 > 366) throw new Error('Date range cannot exceed one year');
  return { start, end };
}

/** YYYY-MM-DD in local time. */
export function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Every day between start and end, for charts with no gaps. */
export function eachDay(start, end) {
  const out = [];
  for (let d = new Date(start.getFullYear(), start.getMonth(), start.getDate()); d <= end; d.setDate(d.getDate() + 1)) out.push(dayKey(d));
  return out;
}

/**
 * Builds CSV text. Values are quoted when needed, and cells that begin with
 * = + - @ (or tab/CR) are prefixed with ' so spreadsheet apps don't run them
 * as formulas (CSV injection).
 * @param {object[]} rows
 * @param {{key:string|function, label:string}[]} columns
 */
export function toCsv(rows, columns) {
  const cell = (v) => {
    if (v === null || v === undefined) return '';
    let s = v instanceof Date ? v.toISOString() : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => cell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => cell(typeof c.key === 'function' ? c.key(r) : r[c.key])).join(','));
  return [header, ...body].join('\r\n') + '\r\n';
}
