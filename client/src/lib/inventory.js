export const STOCK_TONE = { ok: 'green', low: 'amber', out: 'red' };
export const STOCK_LABEL = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' };
export const MOVE_TONE = { purchase: 'green', sale: 'blue', adjustment: 'amber', return: 'violet', void: 'gray' };
export const PAYMENT_LABEL = { cash: 'Cash', card: 'Card', bank: 'Bank transfer' };

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** Mirrors the server's invoice maths for the live POS preview. The server recalculates on save. */
export function previewTotals(lines, discountPct = 0, taxRate = 0) {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const discount = round2((subtotal * discountPct) / 100);
  const tax = round2((subtotal - discount) * taxRate);
  return { subtotal, discount, tax, total: round2(subtotal - discount + tax), items: lines.reduce((s, l) => s + l.qty, 0) };
}

export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
