import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/** Sidebar layout for dashboards. `nav` = [{ to, label, icon, end, roles }]. */
export default function DashboardLayout({ nav, brand, homeTo = '/' }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const items = nav.filter((n) => !n.roles || n.roles.includes(user?.role));
  const linkCls = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`;

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to={homeTo} className="flex items-center gap-2 px-5 py-5 text-white">
        {brand}
      </Link>
      <nav aria-label="Dashboard" className="flex-1 space-y-1 overflow-y-auto px-3">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={linkCls}>
            {Icon && <Icon className="size-5" aria-hidden="true" />}
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
        <p className="truncate text-xs text-slate-400 capitalize">
          {user?.role} · {user?.email}
        </p>
        <button type="button" onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
          <LogOut className="size-4" aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-slate-900 lg:block print:hidden">{sidebar}</aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 lg:hidden print:hidden">
        <Link to={homeTo} className="flex items-center gap-2 text-white">
          {brand}
        </Link>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="grid size-10 place-items-center rounded-lg text-white hover:bg-white/10">
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-slate-900">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute top-4 right-3 grid size-9 place-items-center rounded-lg text-slate-300 hover:bg-white/10">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main id="main" className="lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
