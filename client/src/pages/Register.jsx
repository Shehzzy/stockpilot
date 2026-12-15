import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useForm } from '../hooks/useForm';
import { Input, FormError } from '../components/ui/Field';
import Button from '../components/ui/Button';
import AuthShell from '../components/layout/AuthShell';
import { site } from '../config/site';

const validate = (v) => ({
  name: v.name.trim().length < 2 ? 'Enter your full name' : '',
  email: !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid email' : '',
  phone: v.phone && !/^\+?[0-9][0-9\s-]{8,16}[0-9]$/.test(v.phone.trim()) ? 'Enter a valid phone number' : '',
  password: v.password.length < 8 ? 'Use at least 8 characters' : '',
  confirm: v.confirm !== v.password ? 'Passwords do not match' : '',
});

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  const roles = site.registerRoles || [];

  const form = useForm({
    initial: { name: '', email: '', phone: '', password: '', confirm: '', role: roles[0]?.value || '' },
    validate,
    onSubmit: async ({ confirm: _c, role, ...v }) => {
      const user = await register(roles.length ? { ...v, role } : v);
      navigate(redirect && redirect.startsWith('/') ? redirect : site.homeFor(user), { replace: true });
    },
  });

  if (site.allowRegister === false) return <Navigate to="/login" replace />;

  return (
    <AuthShell title="Create your account" subtitle={site.registerSubtitle}>
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        {roles.length > 1 && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">I am a…</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((r) => (
                <label
                  key={r.value}
                  className={`cursor-pointer rounded-xl border p-3 text-sm transition ${form.values.role === r.value ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-300 hover:border-slate-400'}`}
                >
                  <input type="radio" name="role" value={r.value} checked={form.values.role === r.value} onChange={form.handleChange} className="sr-only" />
                  <span className="block font-semibold text-slate-900">{r.label}</span>
                  <span className="text-slate-600">{r.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Input form={form} name="name" label="Full name" autoComplete="name" required />
        <Input form={form} name="email" label="Email" type="email" autoComplete="email" required />
        <Input form={form} name="phone" label="Phone" type="tel" autoComplete="tel" hint="Optional" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input form={form} name="password" label="Password" type="password" autoComplete="new-password" required />
          <Input form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" required />
        </div>
        <Button type="submit" loading={form.submitting} className="w-full">
          <UserPlus className="size-4" aria-hidden="true" /> Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to={`/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
