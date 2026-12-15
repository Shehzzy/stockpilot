import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Printer, CheckCircle2, Ban, ScanBarcode } from 'lucide-react';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Badge } from '../components/ui/Misc';
import { PageLoader, ErrorState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { money, formatDateTime } from '../lib/format';
import { PAYMENT_LABEL } from '../lib/inventory';

const m2 = (v) => money(v, { decimals: 2 });

export default function SaleInvoice() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const state = useFetch(() => api.get(`/sales/${id}`), [id]);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (state.loading && !state.data) return <PageLoader />;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  const { sale: s, store } = state.data;

  const doVoid = async () => {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/sales/${s._id}/void`, { reason });
      toast.success('Sale voided and items returned to stock');
      setVoiding(false);
      state.reload();
    } catch (err) {
      setError(err.details?.reason || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/sales" className="text-sm text-slate-500 hover:text-brand-700">← All sales</Link>
        <div className="flex flex-wrap gap-2">
          {user.role === 'admin' && s.status === 'completed' && <Button variant="outline" className="text-red-600" onClick={() => setVoiding(true)}><Ban className="size-4" /> Void sale</Button>}
          <Button variant="secondary" to="/pos"><ScanBarcode className="size-4" /> New sale</Button>
          <Button onClick={() => window.print()}><Printer className="size-4" /> Print receipt</Button>
        </div>
      </div>
      {params.get('print') && s.status === 'completed' && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 print:hidden"><CheckCircle2 className="size-5" /> Sale completed. Stock has been updated.</p>
      )}

      <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-slate-300 pb-5">
          <div>
            <p className="text-xl font-extrabold text-slate-900">{store.name}</p>
            <p className="text-sm text-slate-500">Sales receipt</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-mono text-base font-bold">{s.invoiceNo}</p>
            <p className="text-slate-500">{formatDateTime(s.createdAt)}</p>
            <p className="text-slate-500">Cashier: {s.cashier?.name}</p>
          </div>
        </header>
        {s.status === 'voided' && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <Badge tone="red">VOIDED</Badge> {s.voidReason} · by {s.voidedBy?.name} on {formatDateTime(s.voidedAt)}
          </div>
        )}
        {(s.customerName || s.customerPhone) && <p className="mt-4 text-sm text-slate-600">Customer: {[s.customerName, s.customerPhone].filter(Boolean).join(' · ')}</p>}

        <table className="mt-5 w-full text-sm">
          <caption className="sr-only">Items</caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs tracking-wide text-slate-500 uppercase">
              <th scope="col" className="py-2">Item</th>
              <th scope="col" className="py-2 text-right">Qty</th>
              <th scope="col" className="py-2 text-right">Price</th>
              <th scope="col" className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {s.items.map((l) => (
              <tr key={String(l.product)} className="border-b border-slate-100">
                <td className="py-2.5"><span className="font-medium text-slate-900">{l.name}</span><span className="block text-xs text-slate-500">{l.sku}</span></td>
                <td className="py-2.5 text-right">{l.qty}</td>
                <td className="py-2.5 text-right">{m2(l.price)}</td>
                <td className="py-2.5 text-right font-medium">{m2(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-5 ml-auto max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{m2(s.subtotal)}</dd></div>
          {s.discount > 0 && <div className="flex justify-between"><dt className="text-slate-500">Discount ({s.discountPct}%)</dt><dd>−{m2(s.discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-slate-500">Sales tax ({Math.round(s.taxRate * 1000) / 10}%)</dt><dd>{m2(s.tax)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>Total</dt><dd>{m2(s.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Paid by</dt><dd>{PAYMENT_LABEL[s.paymentMethod]}</dd></div>
          {s.paymentMethod === 'cash' && s.amountTendered != null && (
            <>
              <div className="flex justify-between"><dt className="text-slate-500">Cash received</dt><dd>{m2(s.amountTendered)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Change</dt><dd>{m2(s.amountTendered - s.total)}</dd></div>
            </>
          )}
        </dl>
        {user.role === 'admin' && s.profit != null && (
          <p className="mt-5 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 print:hidden">Internal: cost {m2(s.cost)} · gross profit {m2(s.profit)}</p>
        )}
        <p className="mt-8 border-t border-dashed border-slate-300 pt-4 text-center text-xs text-slate-500">Thank you for shopping with us. Please keep this receipt for returns.</p>
      </article>

      <Modal
        open={voiding}
        onClose={() => setVoiding(false)}
        title={`Void ${s.invoiceNo}?`}
        footer={<><Button variant="ghost" onClick={() => setVoiding(false)}>Keep sale</Button><Button variant="danger" loading={busy} onClick={doVoid}>Void sale</Button></>}
      >
        <p className="text-sm text-slate-600">All {s.itemCount} items will be returned to stock and the sale will be excluded from reports. This can’t be undone.</p>
        <label htmlFor="void-reason" className="mt-4 block text-sm font-medium text-slate-700">Reason</label>
        <input id="void-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </Modal>
    </div>
  );
}
