import { useQuery } from '@tanstack/react-query';
import { DollarSign, TrendingUp, Wallet, ShoppingBag, Package, Users, UserCog, CreditCard, Puzzle } from 'lucide-react';
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard } from '@/components/common/ui';
import { dashboardApi } from '@/services/api/dashboardApi';
import { useAuthStore } from '@/store/authStore';

/** Sales, product and customer statistics have no backend API: they show "—", never sample numbers */
const UNAVAILABLE = [
  ['Total sales', DollarSign, 'indigo'], ['Revenue', Wallet, 'blue'], ['Gross profit', TrendingUp, 'green'],
  ['Orders', ShoppingBag, 'amber'], ['Products', Package, 'slate'], ['Customers', Users, 'slate'],
];

/** Dashboard backed by the real API. Query keys include the business id, so tenants never share a cache. */
export default function LiveDashboard() {
  const user = useAuthStore((s) => s.user);
  const business = useAuthStore((s) => s.business);
  const can = (k) => user?.apiPermissions?.includes(k);
  const query = (key, fn, enabled = true) => ({ queryKey: ['live', business?.id, key], queryFn: fn, enabled, meta: { silent: true } });

  const team = useQuery(query('team', dashboardApi.teamSize, can('employees.view')));
  const sub = useQuery(query('subscription', dashboardApi.subscription, can('subscriptions.view')));
  const features = useQuery(query('features', dashboardApi.enabledFeatures));

  const hour = new Date().getHours();
  const failed = [team, sub, features].find((q) => q.error);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user?.name?.split(' ')[0]}`}
        description={[business?.name, business?.categoryName].filter(Boolean).join(' · ')}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {UNAVAILABLE.map(([label, icon, tone]) => (
          <StatCard key={label} label={label} value="—" icon={icon} tone={tone} hint="No API yet" />
        ))}
      </div>

      {failed && <p className="text-sm text-red-600">Some data could not be loaded: {failed.error.message}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {can('employees.view') && (
          <StatCard label="Team members" value={team.data ? `${team.data.count}${team.data.more ? '+' : ''}` : '—'} icon={UserCog} tone="blue" loading={team.isLoading} />
        )}
        {can('subscriptions.view') && (
          <StatCard label="Plan" value={sub.data?.plan || sub.data?.status || '—'} icon={CreditCard} tone="green" loading={sub.isLoading} />
        )}
        <StatCard label="Enabled features" value={features.data?.length ?? '—'} icon={Puzzle} tone="amber" loading={features.isLoading} />
      </div>

      <Card>
        <CardHeader title="Enabled features" subtitle="Switched on for this business" />
        {features.data?.length ? (
          <div className="flex flex-wrap gap-2 p-5">
            {features.data.map((f) => <Badge key={f} tone="indigo">{f}</Badge>)}
          </div>
        ) : (
          <EmptyState title="Nothing to show" description="No feature list was returned." className="py-10" />
        )}
      </Card>
    </div>
  );
}
