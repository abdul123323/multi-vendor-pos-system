import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck, User } from 'lucide-react';
import { employeeApi } from '@/services/api/employeeApi';
import { Avatar, Badge, Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatusBadge, Tabs } from '@/components/common/ui';
import { formatDate } from '@/utils/helpers';

export default function LiveEmployeeDetails() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const { data: e, isLoading, error, refetch } = useQuery({ queryKey: ['live', 'employee', id], queryFn: () => employeeApi.get(id), meta: { silent: true } });
  const perms = useQuery({ queryKey: ['live', 'role-permissions', e?.roleId], queryFn: () => employeeApi.rolePermissions(e.roleId), enabled: !!e?.roleId && tab === 'permissions', meta: { silent: true } });

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/employees" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Employees</Link>}
        title={e.name}
        description={[e.roleName, e.joinedAt && `joined ${formatDate(e.joinedAt)}`].filter(Boolean).join(' · ')}
      />
      <Tabs value={tab} onChange={(t) => setParams({ tab: t })} tabs={[{ value: 'overview', label: 'Overview', icon: User }, { value: 'permissions', label: 'Permissions', icon: ShieldCheck }]} />
      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <div className="flex flex-col items-center p-6 text-center">
              <Avatar name={e.name} size="xl" />
              <p className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{e.name}</p>
              <p className="text-sm text-slate-500">{e.email}</p>
              <div className="mt-3 flex gap-2">
                {e.roleName && <Badge tone="indigo">{e.roleName}</Badge>}
                <StatusBadge status={e.status} />
              </div>
            </div>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Employment details" />
            <div className="p-5">
              <InfoList items={[
                { label: 'Phone', value: e.phone || '—' }, { label: 'Job title', value: e.jobTitle || '—' },
                { label: 'Employee code', value: e.employeeCode || '—' }, { label: 'Role', value: e.roleName || '—' },
                { label: 'Sales processed', value: 'API not available' }, { label: 'Assigned branch', value: 'API not available' },
              ]} />
            </div>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader title="Role permissions" subtitle="Permissions come from the role. Change the role from the employee list." />
          <div className="flex flex-wrap gap-2 p-5 text-sm text-slate-500">
            {!e.roleId && 'The role of this employee was not included in the response.'}
            {perms.isFetching && 'Loading…'}
            {perms.error && perms.error.message}
            {perms.data?.map((p) => <Badge key={p}>{p}</Badge>)}
            {perms.data?.length === 0 && 'This role has no permissions.'}
          </div>
        </Card>
      )}
    </div>
  );
}
