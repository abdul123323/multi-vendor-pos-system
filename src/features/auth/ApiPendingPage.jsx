import { Link } from 'react-router-dom';
import { PlugZap } from 'lucide-react';
import { Button } from '@/components/common/Button';

/** Shown in real-API mode instead of a page that has no data source yet */
export function ApiPendingPage({ title }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
        <PlugZap className="h-7 w-7 text-slate-500" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        <span className="block font-medium text-slate-700 dark:text-slate-300">API not available</span>
        The backend does not provide an API for this module yet.
      </p>
      <Link to="/app/profile" className="mt-6">
        <Button variant="secondary">Go to my profile</Button>
      </Link>
    </div>
  );
}
