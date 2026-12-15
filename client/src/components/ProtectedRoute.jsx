import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui/States';

/** Guards a route: requires login and (optionally) one of `roles`. */
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-md px-6 py-32 text-center">
        <p className="text-5xl font-bold text-brand-600">403</p>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">You don’t have access to this page</h1>
        <p className="mt-2 text-slate-600">Signed in as {user.email} ({user.role}).</p>
      </div>
    );
  }
  return children;
}
