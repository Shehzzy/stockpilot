import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Wallet, TrendingUp, Receipt, Percent, Boxes, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import Button from '../../components/ui/Button';
import { PageTitle, Card, StatCard, Table } from '../../components/ui/Misc';
import { AsyncBoundary } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import { api, toQuery } from '../../lib/api';
import { money, formatDate, localDate } from '../../lib/format';
import { PAYMENT_LABEL } from '../../lib/inventory';

const PRESETS = [
  { label: 'Today', days: 1 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

export default function Reports() {
  const [range, setRange] = useState({ from: localDate(-29), to: localDate() });
  const state = useFetch(() => api.get('/reports/summary', range), [range.from, range.to]);
  const preset = (days) => setRange({ from: localDate(-(days - 1)), to: localDate() });
  const ctl = 'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm';

  return (
    <>
      <PageTitle
        title="Reports"
        subtitle="Sales, profit and inventory health"
        actions={<Button variant="outline" href={`/api/reports/sales.csv${toQuery(range)}`}><Download className="size-4" /> Sales CSV</Button>}
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => {
          const active = range.from === localDate(-(p.days - 1)) && range.to === localDate();
          return <button key={p.label} type="button" aria-pressed={active} onClick={() => preset(p.days)} className={`h-10 rounded-lg px-4 text-sm font-semibold ${active ? 'bg-brand-600 text-white' : 'bg-white ring-1 ring-slate-200 hover:bg-slate-50'}`}>{p.label}</button>;
        })}
        <label className="ml-2 flex items-center gap-2 text-sm text-slate-600">From <input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} className={ctl} /></label>
        <label className="flex items-center gap-2 text-sm text-slate-600">To <input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} className={ctl} /></label>
      </div>
      <AsyncBoundary state={state}>
        {(r) => {
          const t = r.totals;
          const payTotal = r.payments.reduce((s, p) => s + p.total, 0) || 1;
          const catMax = Math.max(1, ...r.categories.map((c) => c.revenue));
          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={Wallet} label="Revenue (incl. tax)" value={money(t.revenue)} hint={`${money(t.tax)} tax · ${money(t.discount)} discounts`} />
                <StatCard icon={TrendingUp} label="Gross profit" value={money(t.profit)} hint={`Cost of goods ${money(t.cost)}`} tone="green" />
                <StatCard icon={Percent} label="Gross margin" value={`${t.margin}%`} hint="Profit ÷ net sales (excl. tax)" tone="violet" />
                <StatCard icon={Receipt} label="Transactions" value={t.sales} hint={`Avg ${money(t.avgSale)} · ${t.items} items · ${t.voided} voided`} tone="blue" />
              </div>
              <Card className="p-5">
                <h2 className="font-semibold text-slate-900">Daily revenue and profit</h2>
                <div className="mt-4 h-80" role="img" aria-label="Bar chart of daily revenue and gross profit">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={r.trend} margin={{ left: 8, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="date" tickFormatter={(v) => formatDate(v, { day: 'numeric', month: 'short' })} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} minTickGap={16} />
                      <YAxis tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={40} />
                      <Tooltip formatter={(v, n) => [money(v), n]} labelFormatter={(v) => formatDate(v, { weekday: 'short', day: 'numeric', month: 'short' })} />
                      <Legend />
                      <Bar dataKey="revenue" name="Revenue" fill="var(--color-brand-500)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="profit" name="Gross profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
                <div>
                  <h2 className="mb-3 font-semibold text-slate-900">Top products by revenue</h2>
                  <Table head={['Product', 'Units', 'Revenue', 'Gross profit']} caption="Top products">
                    {r.topProducts.map((p) => (
                      <tr key={p._id}>
                        <td className="px-4 py-2.5"><Link to={`/products/${p._id}`} className="font-medium hover:text-brand-700">{p.name}</Link><span className="block font-mono text-xs text-slate-500">{p.sku}</span></td>
                        <td className="px-4 py-2.5">{p.qty}</td>
                        <td className="px-4 py-2.5 font-medium">{money(p.revenue)}</td>
                        <td className="px-4 py-2.5 text-emerald-700">{money(p.profit)}</td>
                      </tr>
                    ))}
                  </Table>
                  {r.topProducts.length === 0 && <p className="mt-3 text-sm text-slate-500">No sales in this period.</p>}
                </div>
                <div className="space-y-6">
                  <Card className="p-5">
                    <h2 className="font-semibold text-slate-900">Sales by category</h2>
                    <ul className="mt-4 space-y-3">
                      {r.categories.map((c) => (
                        <li key={c.category} className="text-sm">
                          <div className="flex justify-between"><span>{c.category}</span><span className="font-medium">{money(c.revenue)}</span></div>
                          <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${(c.revenue / catMax) * 100}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                  </Card>
                  <Card className="p-5">
                    <h2 className="font-semibold text-slate-900">Payment methods</h2>
                    <ul className="mt-4 space-y-2 text-sm">
                      {r.payments.map((p) => (
                        <li key={p.method} className="flex justify-between"><span>{PAYMENT_LABEL[p.method]} <span className="text-slate-500">({p.count})</span></span><span className="font-medium">{money(p.total)} · {Math.round((p.total / payTotal) * 100)}%</span></li>
                      ))}
                    </ul>
                  </Card>
                </div>
              </div>
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">Inventory right now</h2>
                  <Button variant="ghost" size="sm" href="/api/products/export.csv"><Download className="size-4" /> Inventory CSV</Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard icon={Boxes} label="Stock value at cost" value={money(r.inventory.costValue)} hint={`${r.inventory.units} units · ${r.inventory.products} products`} tone="violet" />
                  <StatCard icon={Wallet} label="Stock value at retail" value={money(r.inventory.retailValue)} tone="green" />
                  <StatCard icon={AlertTriangle} label="Low stock" value={r.inventory.low} hint={<Link to="/products?stock=low" className="underline">View</Link>} tone="amber" />
                  <StatCard icon={AlertTriangle} label="Out of stock" value={r.inventory.out} hint={<Link to="/products?stock=out" className="underline">View</Link>} tone="red" />
                </div>
              </div>
            </div>
          );
        }}
      </AsyncBoundary>
    </>
  );
}
