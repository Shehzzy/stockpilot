import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, PackagePlus, Archive, ArchiveRestore, Boxes, TrendingUp, Truck, AlertTriangle } from 'lucide-react';
import Button from '../components/ui/Button';
import ProductForm from '../components/inventory/ProductForm';
import StockForm from '../components/inventory/StockForm';
import { ConfirmDialog } from '../components/ui/Modal';
import { PageTitle, Card, StatCard, Badge, Table } from '../components/ui/Misc';
import { PageLoader, ErrorState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { money, formatDateTime, capitalize } from '../lib/format';
import { STOCK_TONE, STOCK_LABEL, MOVE_TONE, signed } from '../lib/inventory';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user.role === 'admin';
  const state = useFetch(() => api.get(`/products/${id}`), [id]);
  const meta = useFetch(() => (isAdmin ? api.get('/products/meta') : Promise.resolve(null)), [isAdmin]);
  const [modal, setModal] = useState(null); // 'edit' | 'stock' | 'archive'
  const [busy, setBusy] = useState(false);

  if (state.loading && !state.data) return <PageLoader />;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  const { product: p, movements, last30 } = state.data;

  const toggleArchive = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/products/${p._id}/archive`);
      toast.success(res.message);
      state.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      setModal(null);
    }
  };

  return (
    <>
      <Link to="/products" className="text-sm text-slate-500 hover:text-brand-700">← Products</Link>
      <PageTitle
        title={p.name}
        subtitle={<span className="font-mono">{p.sku}{p.barcode ? ` · ${p.barcode}` : ''} · {p.category}</span>}
        actions={
          <>
            {p.active && <Button onClick={() => setModal('stock')}><PackagePlus className="size-4" /> Receive / adjust stock</Button>}
            {isAdmin && <Button variant="outline" onClick={() => setModal('edit')}><Pencil className="size-4" /> Edit</Button>}
            {isAdmin && <Button variant="ghost" onClick={() => setModal('archive')}>{p.active ? <><Archive className="size-4" /> Archive</> : <><ArchiveRestore className="size-4" /> Restore</>}</Button>}
          </>
        }
      />
      {!p.active && <p className="mb-4 rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-600">This product is archived and hidden from the POS.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Boxes} label="On hand" value={`${p.stock} ${p.unit}`} hint={<Badge tone={STOCK_TONE[p.status]}>{STOCK_LABEL[p.status]}</Badge>} />
        <StatCard icon={AlertTriangle} label="Reorder level" value={p.reorderLevel} hint={p.suggestedReorder > 0 ? `Suggested order: ${p.suggestedReorder} ${p.unit}` : 'Stock is healthy'} tone="amber" />
        <StatCard icon={TrendingUp} label="Sold, last 30 days" value={last30.qty} hint={money(last30.revenue)} tone="blue" />
        <StatCard icon={Truck} label="Supplier" value={<span className="text-base">{p.supplier?.name || '—'}</span>} hint={p.supplier?.phone} tone="violet" />
      </div>
      <Card className="mt-6 grid gap-4 p-5 text-sm sm:grid-cols-4">
        <div><p className="text-slate-500">Cost price</p><p className="text-lg font-semibold">{money(p.costPrice, { decimals: 2 })}</p></div>
        <div><p className="text-slate-500">Sale price</p><p className="text-lg font-semibold">{money(p.salePrice, { decimals: 2 })}</p></div>
        <div><p className="text-slate-500">Margin</p><p className="text-lg font-semibold">{p.salePrice > 0 ? Math.round(((p.salePrice - p.costPrice) / p.salePrice) * 100) : 0}%</p></div>
        <div><p className="text-slate-500">Stock value (cost)</p><p className="text-lg font-semibold">{money(p.stock * p.costPrice)}</p></div>
      </Card>

      <h2 className="mt-8 mb-3 text-lg font-bold text-slate-900">Stock history</h2>
      <Table head={['When', 'Type', 'Change', 'Balance', 'Reference', 'Note', 'By']} caption="Stock movements">
        {movements.map((m) => (
          <tr key={m._id}>
            <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{formatDateTime(m.createdAt)}</td>
            <td className="px-4 py-2.5"><Badge tone={MOVE_TONE[m.type]}>{capitalize(m.type)}</Badge></td>
            <td className={`px-4 py-2.5 font-semibold ${m.qty > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{signed(m.qty)}</td>
            <td className="px-4 py-2.5">{m.stockAfter}</td>
            <td className="px-4 py-2.5 font-mono text-xs">{m.sale ? <Link to={`/sales/${m.sale}`} className="text-brand-700 hover:underline">{m.reference}</Link> : m.reference || '—'}</td>
            <td className="px-4 py-2.5 text-slate-600">{m.note || '—'}</td>
            <td className="px-4 py-2.5 text-slate-600">{m.user?.name || '—'}</td>
          </tr>
        ))}
      </Table>
      {movements.length === 0 && <p className="mt-3 text-sm text-slate-500">No stock movements yet.</p>}

      {modal === 'edit' && <ProductForm product={p} meta={meta.data} onClose={() => setModal(null)} onSaved={() => { setModal(null); state.reload(); }} />}
      {modal === 'stock' && <StockForm product={p} onClose={() => setModal(null)} onSaved={() => { setModal(null); state.reload(); }} />}
      <ConfirmDialog open={modal === 'archive'} onClose={() => setModal(null)} onConfirm={toggleArchive} loading={busy} danger={p.active} title={p.active ? 'Archive this product?' : 'Restore this product?'} message={p.active ? 'It will be hidden from the POS and product list. Sales history is kept.' : 'It will appear in the POS again.'} confirmLabel={p.active ? 'Archive' : 'Restore'} />
    </>
  );
}
