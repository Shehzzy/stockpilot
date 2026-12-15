import { Input, FormError } from '../components/ui/Field';
import Button from '../components/ui/Button';
import { useForm } from '../hooks/useForm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';

/** Profile + password change. Reused unchanged by every app. */
export default function Account() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const form = useForm({
    initial: { name: user.name, phone: user.phone || '', currentPassword: '', newPassword: '' },
    validate: (v) => ({
      name: v.name.trim().length < 2 ? 'Enter your name' : '',
      newPassword: v.newPassword && v.newPassword.length < 8 ? 'Use at least 8 characters' : '',
      currentPassword: v.newPassword && !v.currentPassword ? 'Enter your current password' : '',
    }),
    onSubmit: async (v) => {
      const { user: updated } = await api.patch('/auth/me', v);
      setUser(updated);
      form.setValues((s) => ({ ...s, currentPassword: '', newPassword: '' }));
      toast.success('Profile updated');
    },
  });
  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Account</h1>
      <p className="mt-1 text-slate-600">{user.email}</p>
      <form noValidate onSubmit={form.handleSubmit} className="mt-8 space-y-5 rounded-2xl border border-slate-200 p-6">
        <FormError message={form.submitError} />
        <Input form={form} name="name" label="Full name" required />
        <Input form={form} name="phone" label="Phone" type="tel" />
        <fieldset className="space-y-4 border-t border-slate-100 pt-5">
          <legend className="text-sm font-semibold text-slate-900">Change password</legend>
          <Input form={form} name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
          <Input form={form} name="newPassword" label="New password" type="password" autoComplete="new-password" hint="Leave blank to keep your current password" />
        </fieldset>
        <Button type="submit" loading={form.submitting}>Save changes</Button>
      </form>
    </div>
  );
}
