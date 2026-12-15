import { useState } from 'react';
import { UserPlus, Pencil } from 'lucide-react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Select, FormError } from '../../components/ui/Field';
import { PageTitle, Table, Badge } from '../../components/ui/Misc';
import { AsyncBoundary } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { money, formatDate, capitalize } from '../../lib/format';

function UserForm({ account, isSelf, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm({
    initial: account ? { name: account.name, email: account.email, phone: account.phone || '', role: account.role, active: account.active !== false, password: '' } : { name: '', email: '', phone: '', role: 'staff', active: true, password: '' },
    validate: (v) => ({
      name: v.name.trim().length < 2 ? 'Enter a name' : '',
      email: !account && !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid email' : '',
      password: (!account || v.password) && v.password.length < 8 ? 'At least 8 characters' : '',
    }),
    onSubmit: async (v) => {
      if (account) {
        await api.patch(`/users/${account._id}`, { name: v.name, phone: v.phone, role: v.role, active: v.active, password: v.password });
      } else {
        await api.post('/users', { name: v.name, email: v.email, phone: v.phone, role: v.role, password: v.password });
      }
      toast.success(account ? 'Account updated' : 'Account created. Share the password with the new user securely.');
      onSaved();
    },
  });
  return (
    <Modal open onClose={onClose} title={account ? `Edit ${account.name}` : 'Add team member'}>
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        <Input form={form} name="name" label="Full name" required />
        <Input form={form} name="email" label="Email" type="email" required={!account} disabled={!!account} />
        <Input form={form} name="phone" label="Phone" type="tel" />
        <Select form={form} name="role" label="Role" disabled={isSelf} options={[{ value: 'staff', label: 'Staff: POS, stock receiving, own sales' }, { value: 'admin', label: 'Admin: full access' }]} />
        <Input form={form} name="password" label={account ? 'New password' : 'Temporary password'} type="password" autoComplete="new-password" required={!account} hint={account ? 'Leave blank to keep the current password' : 'At least 8 characters'} />
        {account && !isSelf && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" checked={form.values.active} onChange={form.handleChange} className="size-4 accent-brand-600" /> Account active (can sign in)</label>}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{account ? 'Save' : 'Create account'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Users() {
  const { user } = useAuth();
  const state = useFetch(() => api.get('/users'), []);
  const [editing, setEditing] = useState(null);
  return (
    <>
      <PageTitle title="Team" subtitle="Staff accounts and today’s activity" actions={<Button onClick={() => setEditing('new')}><UserPlus className="size-4" /> Add team member</Button>} />
      <AsyncBoundary state={state}>
        {({ users }) => (
          <Table head={['Name', 'Email', 'Role', 'Status', 'Sales today', 'Joined', '']} caption="Team members">
            {users.map((u) => (
              <tr key={u._id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{u.name}{String(u._id) === String(user._id) && <span className="ml-2 text-xs text-slate-500">(you)</span>}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3"><Badge tone={u.role === 'admin' ? 'violet' : 'blue'}>{capitalize(u.role)}</Badge></td>
                <td className="px-4 py-3">{u.active !== false ? <Badge tone="green">Active</Badge> : <Badge>Disabled</Badge>}</td>
                <td className="px-4 py-3">{u.today.count} · {money(u.today.total)}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3 text-right"><button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Pencil className="size-4" /></button></td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncBoundary>
      {editing && <UserForm account={editing === 'new' ? null : editing} isSelf={editing !== 'new' && String(editing._id) === String(user._id)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); state.reload(); }} />}
    </>
  );
}
