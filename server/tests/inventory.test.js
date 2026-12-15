import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeInvoice, stockStatus, reorderQty, invoiceNumber, signedQty, dateRange, eachDay, toCsv, round2 } from '../src/lib/inventory.js';

test('round2 avoids floating point drift', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('computeInvoice applies discount before tax and reports profit', () => {
  const inv = computeInvoice(
    [
      { price: 250, qty: 2, cost: 180 },
      { price: 99.5, qty: 3, cost: 60 },
    ],
    { discountPct: 10, taxRate: 0.05 },
  );
  assert.equal(inv.subtotal, 798.5);
  assert.equal(inv.discount, 79.85);
  assert.equal(inv.tax, 35.93); // (798.5 - 79.85) * 0.05 = 35.9325
  assert.equal(inv.total, 754.58);
  assert.equal(inv.cost, 540);
  assert.equal(inv.profit, 178.65);
  assert.equal(inv.itemCount, 5);
  assert.equal(inv.items[1].lineTotal, 298.5);
});

test('computeInvoice rejects bad input', () => {
  assert.throws(() => computeInvoice([]), /at least one item/);
  assert.throws(() => computeInvoice([{ price: 10, qty: 0 }]), /whole numbers/);
  assert.throws(() => computeInvoice([{ price: 10, qty: 1.5 }]), /whole numbers/);
  assert.throws(() => computeInvoice([{ price: 10, qty: 1 }], { discountPct: 80 }), /Discount/);
});

test('stockStatus and reorderQty', () => {
  assert.equal(stockStatus(0, 5), 'out');
  assert.equal(stockStatus(5, 5), 'low');
  assert.equal(stockStatus(6, 5), 'ok');
  assert.equal(reorderQty(3, 10), 17);
  assert.equal(reorderQty(40, 10), 0);
});

test('invoiceNumber pads the sequence', () => {
  assert.equal(invoiceNumber(42, new Date(2026, 4, 1)), 'INV-2026-000042');
});

test('signedQty gives movements the right direction', () => {
  assert.equal(signedQty('purchase', 10), 10);
  assert.equal(signedQty('sale', 3), -3);
  assert.equal(signedQty('void', 3), 3);
  assert.equal(signedQty('adjustment', -4), -4);
  assert.throws(() => signedQty('adjustment', 0), /non-zero/);
  assert.throws(() => signedQty('gift', 1), /Unknown/);
});

test('dateRange defaults, validates and is inclusive', () => {
  const now = new Date(2026, 5, 15, 10);
  const { start, end } = dateRange({}, 7, now);
  assert.equal(start.getDate(), 9);
  assert.equal(end.getDate(), 15);
  assert.equal(end.getHours(), 23);
  assert.equal(eachDay(start, end).length, 7);
  assert.throws(() => dateRange({ from: '2026-06-10', to: '2026-06-01' }), /on or before/);
  assert.throws(() => dateRange({ from: '2024-01-01', to: '2026-01-01' }), /one year/);
});

test('toCsv quotes values and neutralises formulas', () => {
  const csv = toCsv(
    [{ name: 'Tea, green', note: 'says "hi"', f: '=SUM(A1)', n: -5 }],
    [
      { key: 'name', label: 'Name' },
      { key: 'note', label: 'Note' },
      { key: 'f', label: 'F' },
      { key: 'n', label: 'N' },
      { key: (r) => r.n * 2, label: 'Double' },
    ],
  );
  assert.equal(csv, 'Name,Note,F,N,Double\r\n"Tea, green","says ""hi""",\'=SUM(A1),-5,-10\r\n');
});
