import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Search } from 'lucide-react';
import { PageTitle, Table, Badge, Pagination } from '../components/ui/Misc';
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { money, formatDateTime, capitalize } from '../lib/format';
import { PAYMENT_LABEL } from '../lib/inventory';

export default function Sales() {
  const { user } = useAuth();
  const [f, setF] = useState({ q: '', from: '', to: '', status: '', payment: '' });
  const [page, setPage] = useState(1);
  const dq = useDebounce(f.q, 300);
  const state = useFetch(() => api.get('/sales', { ...f, q: dq, page }), [dq, f.from, f.to, f.status, f.payment, page]);
  const set = (k) => (e) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setPage(1);
  };
  const ctl = 'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm';

  return (
    <>
      <PageTitle title="Sales" subtitle={user.role === 'admin' ? 'Every transaction in the store' : 'Sales you have rung up'} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input type="search" value={f.q} onChange={set('q')} placeholder="Invoice or customer" aria-label="Search sales" className={`${ctl} w-60 pl-9`} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">From <input type="date" value={f.from} onChange={set('from')} className={ctl} /></label>
        <label className="flex items-center gap-2 text-sm text-slate-600">To <input type="date" value={f.to} onChange={set('to')} className={ctl} /></label>
        <select value={f.payment} onChange={set('payment')} aria-label="Payment method" className={ctl}>
          <option value="">All payments</option>
          {Object.entries(PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={f.status} onChange={set('status')} aria-label="Status" className={ctl}>
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="voided">Voided</option>
        </select>
      </div>
      {state.loading && !state.data ? <PageLoader /> : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : state.data.items.length === 0 ? (
        <EmptyState icon={Receipt} title="No sales found" text="Try a different date range or search." />
      ) : (
        <>
          <Table head={['Invoice', 'Date', 'Cashier', 'Customer', 'Items', 'Payment', 'Total', 'Status']} caption="Sales">
            {state.data.items.map((s) => (
              <tr key={s._id} className="hover:bg-slate-50">
                <td className="px-4 py-3"><Link to={`/sales/${s._id}`} className="font-mono font-semibold text-brand-700 hover:underline">{s.invoiceNo}</Link></td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDateTime(s.createdAt)}</td>
                <td className="px-4 py-3">{s.cashier?.name}</td>
                <td className="px-4 py-3 text-slate-600">{s.customerName || '—'}</td>
                <td className="px-4 py-3">{s.itemCount}</td>
                <td className="px-4 py-3">{PAYMENT_LABEL[s.paymentMethod]}</td>
                <td className="px-4 py-3 font-semibold whitespace-nowrap">{money(s.total, { decimals: 2 })}</td>
                <td className="px-4 py-3"><Badge tone={s.status === 'completed' ? 'green' : 'gray'}>{capitalize(s.status)}</Badge></td>
              </tr>
            ))}
          </Table>
          <Pagination page={state.data.page} pages={state.data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}
