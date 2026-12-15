import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useForm } from '../hooks/useForm';
import { Input, FormError } from '../components/ui/Field';
import Button from '../components/ui/Button';
import AuthShell from '../components/layout/AuthShell';
import { site } from '../config/site';

const validate = (v) => ({
  email: !v.email.trim() ? 'Enter your email' : !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid email' : '',
  password: !v.password ? 'Enter your password' : '',
});

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get('redirect');

  const form = useForm({
    initial: { email: '', password: '' },
    validate,
    onSubmit: async (v) => {
      const user = await login(v.email, v.password);
      navigate(redirect && redirect.startsWith('/') ? redirect : site.homeFor(user), { replace: true });
    },
  });

  return (
    <AuthShell title="Welcome back" subtitle={`Sign in to your ${site.name} account`}>
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.submitError} />
        <Input form={form} name="email" label="Email" type="email" autoComplete="email" required />
        <Input form={form} name="password" label="Password" type="password" autoComplete="current-password" required />
        <Button type="submit" loading={form.submitting} className="w-full">
          <LogIn className="size-4" aria-hidden="true" /> Sign in
        </Button>
      </form>
      {site.allowRegister !== false && (
        <p className="mt-6 text-center text-sm text-slate-600">
          New here?{' '}
          <Link to={`/register${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      )}

      {site.demoAccounts?.length > 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-4">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Demo accounts (after running the seed script)</p>
          <ul className="mt-3 space-y-2">
            {site.demoAccounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  onClick={() => form.setValues({ email: a.email, password: a.password })}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <UserRound className="size-4 text-brand-600" aria-hidden="true" />
                  <span className="font-semibold text-slate-800">{a.label}</span>
                  <span className="ml-auto truncate text-slate-500">{a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AuthShell>
  );
}
