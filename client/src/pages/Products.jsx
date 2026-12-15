import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, PackageSearch, PackagePlus } from 'lucide-react';
import Button from '../components/ui/Button';
import ProductForm from '../components/inventory/ProductForm';
import StockForm from '../components/inventory/StockForm';
import { PageTitle, Table, Badge, Pagination } from '../components/ui/Misc';
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { STOCK_TONE, STOCK_LABEL } from '../lib/inventory';

export default function Products() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) || '';
  const page = Number(get('page')) || 1;
  const dq = useDebounce(get('q'), 300);
  const state = useFetch(() => api.get('/products', { q: dq, category: get('category'), supplier: get('supplier'), stock: get('stock'), sort: get('sort'), archived: get('archived'), page }), [dq, params.toString()]);
  const meta = useFetch(() => api.get('/products/meta'), []);
  const [editing, setEditing] = useState(null);
  const [stocking, setStocking] = useState(null);

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };
  const ctl = 'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm';

  return (
    <>
      <PageTitle
        title="Products"
        subtitle="Catalogue, prices and stock levels"
        actions={isAdmin && (
          <>
            <Button variant="outline" href="/api/products/export.csv"><Download className="size-4" /> Export CSV</Button>
            <Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add product</Button>
          </>
        )}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input type="search" value={get('q')} onChange={(e) => set('q', e.target.value)} placeholder="Name, SKU or barcode" aria-label="Search products" className={`${ctl} w-64 pl-9`} />
        </div>
        <select value={get('category')} onChange={(e) => set('category', e.target.value)} aria-label="Category" className={ctl}>
          <option value="">All categories</option>
          {(meta.data?.categories || []).map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={get('supplier')} onChange={(e) => set('supplier', e.target.value)} aria-label="Supplier" className={ctl}>
          <option value="">All suppliers</option>
          {(meta.data?.suppliers || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select value={get('stock')} onChange={(e) => set('stock', e.target.value)} aria-label="Stock level" className={ctl}>
          <option value="">Any stock level</option>
          <option value="attention">Needs reorder (low + out)</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <select value={get('sort')} onChange={(e) => set('sort', e.target.value)} aria-label="Sort" className={ctl}>
          <option value="">Name A–Z</option>
          <option value="stock">Stock: low to high</option>
          <option value="-stock">Stock: high to low</option>
          <option value="-price">Price: high to low</option>
          <option value="-updated">Recently updated</option>
        </select>
        {isAdmin && (
          <label className="flex items-center gap-2 px-2 text-sm text-slate-600"><input type="checkbox" checked={get('archived') === 'true'} onChange={(e) => set('archived', e.target.checked ? 'true' : '')} className="size-4 accent-brand-600" /> Archived</label>
        )}
      </div>

      {state.loading && !state.data ? <PageLoader /> : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : state.data.items.length === 0 ? (
        <EmptyState icon={PackageSearch} title="No products found" text="Try a different search or filter." />
      ) : (
        <>
          <Table head={['Product', 'Category', 'Supplier', 'Cost', 'Price', 'Stock', '']} caption="Products">
            {state.data.items.map((p) => (
              <tr key={p._id} className="hover:bg-slate-50">
                <td className="px-4 py-3"><Link to={`/products/${p._id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.name}</Link><span className="block font-mono text-xs text-slate-500">{p.sku}</span></td>
                <td className="px-4 py-3 text-slate-600">{p.category}</td>
                <td className="px-4 py-3 text-slate-600">{p.supplier?.name || '—'}</td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{money(p.costPrice, { decimals: 2 })}</td>
                <td className="px-4 py-3 font-medium whitespace-nowrap">{money(p.salePrice, { decimals: 2 })}</td>
                <td className="px-4 py-3 whitespace-nowrap"><span className="font-semibold">{p.stock}</span> <span className="text-xs text-slate-500">{p.unit}</span> <Badge tone={STOCK_TONE[p.status]} className="ml-1">{STOCK_LABEL[p.status]}</Badge></td>
                <td className="px-4 py-3 text-right">
                  {p.active && <button type="button" onClick={() => setStocking(p)} aria-label={`Update stock for ${p.name}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"><PackagePlus className="size-4" /> Stock</button>}
                </td>
              </tr>
            ))}
          </Table>
          <Pagination page={state.data.page} pages={state.data.pages} onChange={(p) => set('page', String(p))} />
        </>
      )}

      {editing && <ProductForm product={editing === 'new' ? null : editing} meta={meta.data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); state.reload(); meta.reload(); }} />}
      {stocking && <StockForm product={stocking} onClose={() => setStocking(null)} onSaved={() => { setStocking(null); state.reload(); }} />}
    </>
  );
}
