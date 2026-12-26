import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { Card, CardHeader, ErrorState, PageHeader, StatCard, StatusBadge } from '@/components/common/ui';
import { DataTable } from '@/components/tables/DataTable';
import { dashboardApi } from '@/services/api/dashboardApi';
import { formatDate, formatNumber } from '@/utils/helpers';

const words = (key) => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').toLowerCase();

/** One card per number the backend sends, labelled from its field name (no assumed field names) */
const numbers = (value, path = []) => {
  if (typeof value === 'number') return [{ label: words(path.join(' ')).replace(/^./, (c) => c.toUpperCase()), value }];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([k, v]) => numbers(v, [...path, k]));
};

export default function LiveAdminDashboard() {
  const summary = useQuery({ queryKey: ['live', 'admin', 'summary'], queryFn: dashboardApi.adminSummary, meta: { silent: true } });
  const recent = useQuery({ queryKey: ['live', 'admin', 'recent'], queryFn: dashboardApi.recentRegistrations, meta: { silent: true } });

  if (summary.error) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Platform overview" description="All tenant businesses, users and subscriptions on RetailPro." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {summary.isLoading
          ? Array.from({ length: 6 }, (_, i) => <StatCard key={i} label="Loading" icon={BarChart3} loading />)
          : numbers(summary.data).map((s) => <StatCard key={s.label} label={s.label} value={formatNumber(s.value)} icon={BarChart3} />)}
      </div>

      <Card>
        <CardHeader title="Recently registered" />
        {recent.error ? (
          <ErrorState error={recent.error} onRetry={recent.refetch} />
        ) : (
          <DataTable
            loading={recent.isLoading}
            rows={(recent.data || []).map((r, i) => ({ ...r, id: r.id || r._id || i }))}
            columns={[
              { key: 'name', header: 'Business', render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name || '—'}</span> },
              { key: 'status', header: 'Status', render: (r) => (r.status ? <StatusBadge status={r.status} /> : '—') },
              { key: 'createdAt', header: 'Registered', render: (r) => (r.createdAt ? formatDate(r.createdAt) : '—') },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
