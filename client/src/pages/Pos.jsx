import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Minus, Plus, Trash2, ShoppingBasket, Banknote, CreditCard, Landmark } from 'lucide-react';
import Button from '../components/ui/Button';
import { Badge } from '../components/ui/Misc';
import { FormError } from '../components/ui/Field';
import { Spinner } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { previewTotals, STOCK_TONE } from '../lib/inventory';

const PAYMENTS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'bank', label: 'Bank', icon: Landmark },
];

export default function Pos() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const dq = useDebounce(q, 200);
  const results = useFetch(() => api.get('/products/pos', { q: dq, category }), [dq, category]);
  const meta = useFetch(() => api.get('/products/meta'), []);
  const settings = useFetch(() => api.get('/settings'), []);
  const [cart, setCart] = useState([]); // [{ _id, name, sku, price, qty, stock }]
  const [discountPct, setDiscount] = useState(0);
  const [payment, setPayment] = useState('cash');
  const [tendered, setTendered] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const searchRef = useRef(null);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  const taxRate = settings.data?.taxRate ?? 0;
  const totals = useMemo(() => previewTotals(cart, discountPct, taxRate), [cart, discountPct, taxRate]);
  const change = payment === 'cash' && tendered !== '' ? Number(tendered) - totals.total : null;

  const add = (p) => {
    setError('');
    setCart((c) => {
      const existing = c.find((l) => l._id === p._id);
      if (existing) {
        if (existing.qty >= p.stock) {
          toast.error(`Only ${p.stock} × ${p.name} in stock`);
          return c;
        }
        return c.map((l) => (l._id === p._id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...c, { _id: p._id, name: p.name, sku: p.sku, price: p.salePrice, stock: p.stock, qty: 1 }];
    });
  };
  const setQty = (id, qty) => setCart((c) => c.map((l) => (l._id === id ? { ...l, qty: Math.max(1, Math.min(l.stock, qty || 1)) } : l)));

  // Enter in the search box adds an exact SKU/barcode match (works with USB barcode scanners).
  const onSearchKey = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const items = results.data?.items || [];
    const exact = items.find((p) => p.sku.toLowerCase() === q.trim().toLowerCase() || p.barcode === q.trim());
    const hit = exact || (items.length === 1 ? items[0] : null);
    if (hit && hit.stock > 0) {
      add(hit);
      setQ('');
    }
  };

  const reset = () => {
    setCart([]);
    setDiscount(0);
    setTendered('');
    setCustomerName('');
    setCustomerPhone('');
    setPayment('cash');
  };

  const checkout = async () => {
    setError('');
    if (!cart.length) return setError('Add at least one product');
    if (change !== null && change < 0) return setError('Cash received is less than the total');
    setSaving(true);
    try {
      const { sale } = await api.post('/sales', {
        items: cart.map((l) => ({ product: l._id, qty: l.qty })),
        discountPct: Number(discountPct) || 0,
        paymentMethod: payment,
        amountTendered: payment === 'cash' && tendered !== '' ? Number(tendered) : undefined,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
      });
      toast.success(`Sale ${sale.invoiceNo} completed`);
      reset();
      results.reload();
      navigate(`/sales/${sale._id}?print=1`);
    } catch (err) {
      setError(err.message);
      if (err.status === 409) results.reload();
    } finally {
      setSaving(false);
    }
  };

  const ctl = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
      <section aria-labelledby="pos-products">
        <h1 id="pos-products" className="text-2xl font-bold text-slate-900">Point of sale</h1>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder="Search name, or scan SKU / barcode and press Enter" aria-label="Search products" className={`${ctl} h-11 pl-9`} />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={`${ctl} h-11 sm:w-48`}>
            <option value="">All categories</option>
            {(meta.data?.categories || []).map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="mt-4" aria-live="polite">
          {results.loading && !results.data ? (
            <div className="grid place-items-center py-16"><Spinner /></div>
          ) : results.error ? (
            <p className="text-sm text-red-600">{results.error.message}</p>
          ) : results.data.items.length === 0 ? (
            <p className="py-10 text-center text-slate-500">No products match “{q}”.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
              {results.data.items.map((p) => {
                const inCart = cart.find((l) => l._id === p._id)?.qty || 0;
                return (
                  <li key={p._id}>
                    <button type="button" disabled={p.stock - inCart <= 0} onClick={() => add(p)} className="flex h-full w-full flex-col rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-brand-400 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50">
                      <span className="text-xs text-slate-500">{p.category}</span>
                      <span className="mt-0.5 line-clamp-2 flex-1 text-sm font-semibold text-slate-900">{p.name}</span>
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <strong className="text-brand-700">{money(p.salePrice)}</strong>
                        <Badge tone={STOCK_TONE[p.status]}>{p.stock - inCart} left</Badge>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <aside aria-labelledby="cart-title" className="xl:sticky xl:top-6 xl:self-start">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 id="cart-title" className="flex items-center gap-2 font-bold text-slate-900"><ShoppingBasket className="size-5 text-brand-600" /> Current sale</h2>
            {cart.length > 0 && <button type="button" onClick={reset} className="text-sm font-semibold text-slate-500 hover:text-red-600">Clear</button>}
          </div>
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {cart.map((l) => (
              <li key={l._id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{l.name}</p>
                  <p className="text-xs text-slate-500">{money(l.price)} × {l.qty} = <strong className="text-slate-700">{money(l.price * l.qty)}</strong></p>
                </div>
                <div className="flex items-center rounded-lg border border-slate-200">
                  <button type="button" onClick={() => setQty(l._id, l.qty - 1)} aria-label={`Decrease ${l.name}`} className="grid size-8 place-items-center hover:bg-slate-50"><Minus className="size-3.5" /></button>
                  <input type="number" min="1" max={l.stock} value={l.qty} onChange={(e) => setQty(l._id, parseInt(e.target.value, 10))} aria-label={`${l.name} quantity`} className="w-10 border-x border-slate-200 text-center text-sm outline-none [appearance:textfield]" />
                  <button type="button" onClick={() => setQty(l._id, l.qty + 1)} disabled={l.qty >= l.stock} aria-label={`Increase ${l.name}`} className="grid size-8 place-items-center hover:bg-slate-50 disabled:opacity-30"><Plus className="size-3.5" /></button>
                </div>
                <button type="button" onClick={() => setCart((c) => c.filter((x) => x._id !== l._id))} aria-label={`Remove ${l.name}`} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" /></button>
              </li>
            ))}
            {cart.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">Tap a product or scan a barcode to add it.</li>}
          </ul>

          <div className="space-y-4 border-t border-slate-100 px-5 py-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-slate-700">Discount %
                <select value={discountPct} onChange={(e) => setDiscount(Number(e.target.value))} className={`${ctl} mt-1`}>
                  {[0, 5, 10, 15, 20, 25, 50].map((d) => <option key={d} value={d}>{d}%</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">Customer (optional)
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={80} className={`${ctl} mt-1`} />
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">Customer phone (optional)
              <input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} maxLength={30} className={`${ctl} mt-1`} />
            </label>

            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal ({totals.items} items)</dt><dd>{money(totals.subtotal, { decimals: 2 })}</dd></div>
              {totals.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount ({discountPct}%)</dt><dd>−{money(totals.discount, { decimals: 2 })}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500">Sales tax ({Math.round(taxRate * 1000) / 10}%)</dt><dd>{money(totals.tax, { decimals: 2 })}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-lg font-bold"><dt>Total</dt><dd>{money(totals.total, { decimals: 2 })}</dd></div>
            </dl>

            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Payment</legend>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {PAYMENTS.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={payment === id} onClick={() => setPayment(id)} className={`flex h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold ${payment === id ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 hover:border-brand-400'}`}>
                    <Icon className="size-4" /> {label}
                  </button>
                ))}
              </div>
            </fieldset>
            {payment === 'cash' && (
              <div className="grid grid-cols-2 items-end gap-3">
                <label className="text-sm font-medium text-slate-700">Cash received
                  <input type="number" min="0" step="any" value={tendered} onChange={(e) => setTendered(e.target.value)} className={`${ctl} mt-1`} />
                </label>
                <p className={`pb-2 text-right text-sm font-semibold ${change !== null && change < 0 ? 'text-red-600' : 'text-slate-700'}`}>
                  {change === null ? '' : change < 0 ? `Short by ${money(-change, { decimals: 2 })}` : `Change: ${money(change, { decimals: 2 })}`}
                </p>
              </div>
            )}
            <FormError message={error} />
            <Button className="w-full" size="lg" loading={saving} disabled={!cart.length} onClick={checkout}>
              Complete sale · {money(totals.total, { decimals: 2 })}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
