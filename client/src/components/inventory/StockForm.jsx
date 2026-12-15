import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, FormError } from '../ui/Field';
import { useForm } from '../../hooks/useForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';

const TYPES = [
  { id: 'purchase', label: 'Receive stock', help: 'Goods delivered by a supplier. Adds to stock.' },
  { id: 'return', label: 'Customer return', help: 'Items returned in sellable condition. Adds to stock.' },
  { id: 'adjustment', label: 'Adjustment', help: 'Stock count correction, damage or loss. Use a negative number to remove.', admin: true },
];

/** Every stock change goes through here and is recorded in the stock ledger. */
export default function StockForm({ product, onClose, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const types = TYPES.filter((t) => !t.admin || user.role === 'admin');
  const form = useForm({
    initial: { type: 'purchase', qty: '', unitCost: product.costPrice, reference: '', note: '' },
    validate: (v) => {
      const q = Number(v.qty);
      return {
        qty: !Number.isInteger(q) || q === 0 ? 'Enter a whole number (not zero)' : v.type !== 'adjustment' && q < 0 ? 'Use a positive number' : v.type === 'adjustment' && product.stock + q < 0 ? `Only ${product.stock} in stock` : '',
        note: v.type === 'adjustment' && !v.note.trim() ? 'Give a reason' : '',
      };
    },
    onSubmit: async (v) => {
      const res = await api.post(`/products/${product._id}/stock`, {
        type: v.type,
        qty: Number(v.qty),
        unitCost: v.type === 'purchase' && v.unitCost !== '' ? Number(v.unitCost) : undefined,
        reference: v.reference || undefined,
        note: v.note || undefined,
      });
      toast.success(`Stock updated: ${res.product.stock} ${product.unit} on hand`);
      onSaved(res.product);
    },
  });
  const q = Number(form.values.qty) || 0;
  const after = product.stock + (form.values.type === 'adjustment' ? q : Math.abs(q));

  return (
    <Modal open onClose={onClose} title={`Update stock · ${product.name}`}>
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Type</legend>
          <div className="mt-2 space-y-2">
            {types.map((t) => (
              <label key={t.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${form.values.type === t.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                <input type="radio" name="type" value={t.id} checked={form.values.type === t.id} onChange={form.handleChange} className="mt-1 accent-brand-600" />
                <span><span className="block text-sm font-semibold text-slate-900">{t.label}</span><span className="text-xs text-slate-500">{t.help}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input form={form} name="qty" label="Quantity" type="number" step="1" required hint={`Now ${product.stock} → after ${after}`} />
          {form.values.type === 'purchase' && <Input form={form} name="unitCost" label="Unit cost (Rs.)" type="number" min="0" step="any" hint="Updates the product cost price" />}
          <Input form={form} name="reference" label="Reference" placeholder="PO / delivery note no." />
        </div>
        <Input form={form} name="note" label={form.values.type === 'adjustment' ? 'Reason' : 'Note'} required={form.values.type === 'adjustment'} />
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
