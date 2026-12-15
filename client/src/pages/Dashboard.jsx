import { Link } from 'react-router-dom';
import { Wallet, Receipt, PackageOpen, AlertTriangle, ScanBarcode } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import Button from '../components/ui/Button';
import { AsyncBoundary } from '../components/ui/States';
import { StatCard, Card, PageTitle, Badge } from '../components/ui/Misc';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { money, formatDate, formatDateTime, capitalize } from '../lib/format';
import { PAYMENT_LABEL } from '../lib/inventory';

function change(today, yesterday) {
  if (!yesterday) return today ? 'First sales since yesterday' : 'No sales yesterday';
  const pct = Math.round(((today - yesterday) / yesterday) * 100);
  return `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs yesterday (${money(yesterday)})`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const state = useFetch(() => api.get('/reports/dashboard'), []);
  return (
    <>
      <PageTitle title={`Hello, ${user.name.split(' ')[0]}`} subtitle={formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} actions={<Button to="/pos"><ScanBarcode className="size-4" /> New sale</Button>} />
      <AsyncBoundary state={state}>
        {(d) => (
          <div className="space-y-6">
            {d.scope === 'mine' && <p className="rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-800">Sales figures show the sales you rang up.</p>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Wallet} label="Sales today" value={money(d.today.revenue)} hint={change(d.today.revenue, d.yesterday.revenue)} />
              <StatCard icon={Receipt} label="Transactions today" value={d.today.sales} hint={`${d.yesterday.sales} yesterday`} tone="blue" />
              <StatCard icon={PackageOpen} label="Items sold today" value={d.today.items} tone="violet" />
              <StatCard icon={AlertTriangle} label="Need reordering" value={d.reorderCount} hint="At or below reorder level" tone="amber" />
            </div>
            <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
              <Card className="p-5">
                <h2 className="font-semibold text-slate-900">Sales, last 14 days</h2>
                <div className="mt-4 h-72" role="img" aria-label="Area chart of daily sales for the last 14 days">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={d.trend} margin={{ left: 8, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="date" tickFormatter={(v) => formatDate(v, { day: 'numeric', month: 'short' })} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={40} />
                      <Tooltip formatter={(v) => [money(v), 'Sales']} labelFormatter={(v) => formatDate(v, { weekday: 'short', day: 'numeric', month: 'short' })} />
                      <Area type="monotone" dataKey="revenue" stroke="var(--color-brand-600)" strokeWidth={2} fill="url(#rev)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">Reorder soon</h2>
                  <Link to="/products?stock=attention" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
                </div>
                <ul className="mt-4 divide-y divide-slate-100">
                  {d.reorder.map((p) => (
                    <li key={p._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <Link to={`/products/${p._id}`} className="min-w-0 hover:text-brand-700"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-slate-500">{p.sku}</span></Link>
                      <Badge tone={p.stock <= 0 ? 'red' : 'amber'}>{p.stock} / {p.reorderLevel}</Badge>
                    </li>
                  ))}
                  {d.reorder.length === 0 && <li className="py-4 text-sm text-slate-500">All products are above their reorder level.</li>}
                </ul>
              </Card>
            </div>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Recent sales</h2>
                <Link to="/sales" className="text-sm font-semibold text-brand-700 hover:underline">All sales</Link>
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {d.recent.map((s) => (
                  <li key={s._id}>
                    <Link to={`/sales/${s._id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm hover:bg-slate-50">
                      <span className="font-mono font-semibold text-slate-900">{s.invoiceNo}</span>
                      <span className="text-slate-500">{formatDateTime(s.createdAt)}</span>
                      <span className="text-slate-500">{s.cashier?.name} · {PAYMENT_LABEL[s.paymentMethod]}</span>
                      <span className="flex items-center gap-2">{s.status === 'voided' && <Badge tone="gray">{capitalize(s.status)}</Badge>}<strong>{money(s.total, { decimals: 2 })}</strong></span>
                    </Link>
                  </li>
                ))}
                {d.recent.length === 0 && <li className="py-4 text-sm text-slate-500">No sales yet.</li>}
              </ul>
            </Card>
          </div>
        )}
      </AsyncBoundary>
    </>
  );
}
