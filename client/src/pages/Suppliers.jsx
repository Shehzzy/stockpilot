import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Phone, Mail, MapPin, Truck } from 'lucide-react';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Input, Textarea, FormError } from '../components/ui/Field';
import { PageTitle, Card, Badge } from '../components/ui/Misc';
import { AsyncBoundary, EmptyState } from '../components/ui/States';
import { useFetch } from '../hooks/useFetch';
import { useForm } from '../hooks/useForm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { money } from '../lib/format';

const blank = { name: '', contactName: '', phone: '', email: '', address: '', notes: '' };

function SupplierForm({ supplier, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm({
    initial: supplier ? { ...blank, ...supplier } : blank,
    validate: (v) => ({
      name: v.name.trim().length < 2 ? 'Enter the supplier name' : '',
      email: v.email && !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid email' : '',
    }),
    onSubmit: async (v) => {
      const body = { name: v.name, contactName: v.contactName, phone: v.phone, email: v.email, address: v.address, notes: v.notes };
      if (supplier) await api.put(`/suppliers/${supplier._id}`, body);
      else await api.post('/suppliers', body);
      toast.success(supplier ? 'Supplier updated' : 'Supplier added');
      onSaved();
    },
  });
  return (
    <Modal open onClose={onClose} title={supplier ? `Edit ${supplier.name}` : 'Add supplier'} size="max-w-xl">
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        <Input form={form} name="name" label="Company name" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input form={form} name="contactName" label="Contact person" />
          <Input form={form} name="phone" label="Phone" type="tel" />
          <Input form={form} name="email" label="Email" type="email" className="sm:col-span-2" />
        </div>
        <Input form={form} name="address" label="Address" />
        <Textarea form={form} name="notes" label="Notes" rows={3} hint="Payment terms, delivery days, etc." />
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{supplier ? 'Save changes' : 'Add supplier'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Suppliers() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [showAll, setShowAll] = useState(false);
  const state = useFetch(() => api.get('/suppliers', { active: showAll ? 'all' : '' }), [showAll]);
  const [editing, setEditing] = useState(null);
  const toast = useToast();

  const toggle = async (s) => {
    try {
      await api.patch(`/suppliers/${s._id}/toggle`);
      toast.success(s.active ? 'Supplier deactivated' : 'Supplier reactivated');
      state.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageTitle title="Suppliers" subtitle="Who you buy from, and what they supply" actions={isAdmin && <Button onClick={() => setEditing('new')}><Plus className="size-4" /> Add supplier</Button>} />
      {isAdmin && <label className="mb-4 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="size-4 accent-brand-600" /> Show inactive suppliers</label>}
      <AsyncBoundary state={state}>
        {({ suppliers }) =>
          suppliers.length === 0 ? <EmptyState icon={Truck} title="No suppliers yet" /> : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {suppliers.map((s) => (
                <li key={s._id}>
                  <Card className={`flex h-full flex-col p-5 ${s.active ? '' : 'opacity-60'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-bold text-slate-900">{s.name}</h2>
                        {s.contactName && <p className="text-sm text-slate-500">{s.contactName}</p>}
                      </div>
                      {!s.active && <Badge>Inactive</Badge>}
                      {s.lowStock > 0 && <Badge tone="amber">{s.lowStock} to reorder</Badge>}
                    </div>
                    <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-600">
                      {s.phone && <li className="flex items-center gap-2"><Phone className="size-4 text-slate-400" /><a href={`tel:${s.phone}`} className="hover:underline">{s.phone}</a></li>}
                      {s.email && <li className="flex items-center gap-2"><Mail className="size-4 text-slate-400" /><a href={`mailto:${s.email}`} className="truncate hover:underline">{s.email}</a></li>}
                      {s.address && <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />{s.address}</li>}
                    </ul>
                    {s.notes && <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{s.notes}</p>}
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                      <Link to={`/products?supplier=${s._id}`} className="font-semibold text-brand-700 hover:underline">{s.products} products · {money(s.stockValue)}</Link>
                      {isAdmin && (
                        <span className="flex gap-1">
                          <button type="button" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Pencil className="size-4" /></button>
                          <button type="button" onClick={() => toggle(s)} className="rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-slate-100">{s.active ? 'Deactivate' : 'Reactivate'}</button>
                        </span>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </AsyncBoundary>
      {editing && <SupplierForm supplier={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); state.reload(); }} />}
    </>
  );
}
