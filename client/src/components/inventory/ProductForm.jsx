import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, FormError } from '../ui/Field';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';

const blank = { name: '', sku: '', barcode: '', category: '', unit: 'pcs', costPrice: '', salePrice: '', reorderLevel: 10, supplier: '', openingStock: 0 };

export default function ProductForm({ product, meta, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm({
    initial: product ? { ...blank, ...product, supplier: product.supplier?._id || product.supplier || '' } : blank,
    validate: (v) => ({
      name: v.name.trim().length < 2 ? 'Enter a product name' : '',
      sku: !/^[A-Za-z0-9-_]{2,40}$/.test(v.sku.trim()) ? 'Letters, numbers, - and _ only' : '',
      category: v.category.trim().length < 2 ? 'Enter a category' : '',
      costPrice: v.costPrice === '' || Number(v.costPrice) < 0 ? 'Enter the cost price' : '',
      salePrice: v.salePrice === '' ? 'Enter the sale price' : Number(v.salePrice) < Number(v.costPrice) ? 'Sale price is below cost' : '',
    }),
    onSubmit: async (v) => {
      const body = {
        name: v.name, sku: v.sku, barcode: v.barcode, category: v.category, unit: v.unit,
        costPrice: Number(v.costPrice), salePrice: Number(v.salePrice), reorderLevel: Number(v.reorderLevel) || 0,
        supplier: v.supplier || null,
        ...(!product && { openingStock: Number(v.openingStock) || 0 }),
      };
      const res = product ? await api.put(`/products/${product._id}`, body) : await api.post('/products', body);
      toast.success(product ? 'Product updated' : 'Product added');
      onSaved(res.product);
    },
  });
  const margin = Number(form.values.salePrice) > 0 ? Math.round(((form.values.salePrice - form.values.costPrice) / form.values.salePrice) * 100) : null;

  return (
    <Modal open onClose={onClose} title={product ? `Edit ${product.name}` : 'Add product'} size="max-w-2xl">
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input form={form} name="name" label="Product name" required className="sm:col-span-2" />
          <Input form={form} name="sku" label="SKU" required hint="Unique stock code" />
          <Input form={form} name="barcode" label="Barcode" />
          <Input form={form} name="category" label="Category" required list="categories" />
          <datalist id="categories">{(meta?.categories || []).map((c) => <option key={c} value={c} />)}</datalist>
          <Input form={form} name="unit" label="Unit" hint="e.g. pcs, box, bottle" />
          <Input form={form} name="costPrice" label="Cost price (Rs.)" type="number" min="0" step="any" required />
          <Input form={form} name="salePrice" label="Sale price (Rs.)" type="number" min="0" step="any" required hint={margin !== null ? `Margin ${margin}%` : undefined} />
          <Input form={form} name="reorderLevel" label="Reorder level" type="number" min="0" hint="Alert when stock falls to this level" />
          <Select form={form} name="supplier" label="Supplier" placeholder="No supplier" options={(meta?.suppliers || []).map((s) => ({ value: s._id, label: s.name }))} />
          {!product && <Input form={form} name="openingStock" label="Opening stock" type="number" min="0" hint="Recorded as a purchase in the stock ledger" />}
        </div>
        {product && <p className="text-xs text-slate-500">Stock can’t be edited here. Use “Receive / adjust stock” on the product page so every change is recorded.</p>}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{product ? 'Save changes' : 'Add product'}</Button>
        </div>
      </form>
    </Modal>
  );
}
