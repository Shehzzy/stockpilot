import { useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { PageTitle, Table, Badge, Pagination } from '../components/ui/Misc';
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { api } from '../lib/api';
import { formatDateTime, capitalize } from '../lib/format';
import { MOVE_TONE, signed } from '../lib/inventory';

/** Store-wide, append-only stock ledger. */
export default function Movements() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const state = useFetch(() => api.get('/products/movements', { type, page }), [type, page]);

  return (
    <>
      <PageTitle title="Stock ledger" subtitle="Every change to stock, with who made it and why" />
      <div role="group" aria-label="Filter by type" className="mb-4 flex flex-wrap gap-2">
        {['', 'purchase', 'sale', 'return', 'adjustment', 'void'].map((t) => (
          <button key={t || 'all'} type="button" aria-pressed={type === t} onClick={() => { setType(t); setPage(1); }} className={`h-9 rounded-full px-4 text-sm font-semibold ${type === t ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
            {t ? capitalize(t) : 'All'}
          </button>
        ))}
      </div>
      {state.loading && !state.data ? <PageLoader /> : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : state.data.items.length === 0 ? (
        <EmptyState icon={History} title="No stock movements" />
      ) : (
        <>
          <Table head={['When', 'Product', 'Type', 'Change', 'Balance', 'Reference', 'Note', 'By']} caption="Stock movements">
            {state.data.items.map((m) => (
              <tr key={m._id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{formatDateTime(m.createdAt)}</td>
                <td className="px-4 py-2.5">{m.product ? <Link to={`/products/${m.product._id}`} className="font-medium hover:text-brand-700">{m.product.name}</Link> : '—'}</td>
                <td className="px-4 py-2.5"><Badge tone={MOVE_TONE[m.type]}>{capitalize(m.type)}</Badge></td>
                <td className={`px-4 py-2.5 font-semibold ${m.qty > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{signed(m.qty)}</td>
                <td className="px-4 py-2.5">{m.stockAfter}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{m.sale ? <Link to={`/sales/${m.sale}`} className="text-brand-700 hover:underline">{m.reference}</Link> : m.reference || '—'}</td>
                <td className="max-w-56 truncate px-4 py-2.5 text-slate-600">{m.note || '—'}</td>
                <td className="px-4 py-2.5 text-slate-600">{m.user?.name || '—'}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={state.data.page} pages={state.data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}
