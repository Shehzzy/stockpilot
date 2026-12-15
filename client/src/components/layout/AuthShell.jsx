import { Link } from 'react-router-dom';
import { site } from '../../config/site';
import Logo from '../Logo';

/** Split-screen wrapper for login / register pages. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-900 lg:block">
        <img src={site.authImage} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-brand-900/40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link to="/" className="w-fit">
            <Logo light />
          </Link>
          <div>
            <p className="max-w-md text-3xl leading-tight font-bold">{site.authQuote}</p>
            <p className="mt-4 max-w-md text-white/70">{site.tagline}</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
