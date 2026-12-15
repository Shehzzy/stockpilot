import Button from '../components/ui/Button';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-6 py-32 text-center">
      <p className="text-7xl font-extrabold text-brand-600">404</p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you’re looking for doesn’t exist or has moved.</p>
      <Button to="/" className="mt-8">
        Back to home
      </Button>
    </div>
  );
}
