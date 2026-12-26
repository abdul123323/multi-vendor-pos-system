import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, PlugZap, Power } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { businessApi } from '@/services/api/businessApi';
import { adminApi } from '@/services/api/adminApi';
import { Avatar, Badge, Card, CardHeader, EmptyState, ErrorState, InfoList, PageHeader, PageSkeleton, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { formatDate } from '@/utils/helpers';

export default function LiveBusinessDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const { data: b, isLoading, error, refetch } = useQuery({ queryKey: ['live', 'admin', 'business', id], queryFn: () => businessApi.get(id), meta: { silent: true } });
  const members = useQuery({ queryKey: ['live', 'admin', 'members', id], queryFn: () => businessApi.members(id), meta: { silent: true } });
  const setStatus = useAppMutation(adminApi.setBusinessStatus, { success: 'Business status updated', onSuccess: () => refetch() });

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const status = b.status === 'active' ? 'suspended' : 'active';
  const a = b.address || {};

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/admin/businesses" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Businesses</Link>}
        title={<span className="flex items-center gap-3"><Avatar name={b.name} className="rounded-lg" />{b.name}<StatusBadge status={b.status} /></span>}
        description={[b.categoryName, b.createdAt && `registered ${formatDate(b.createdAt)}`].filter(Boolean).join(' · ')}
        actions={
          <>
            <Button variant={status === 'suspended' ? 'secondary' : 'success'} icon={Power} onClick={() => confirm({ title: `${status === 'active' ? 'Activate' : 'Suspend'} business?`, message: status === 'active' ? 'Members will regain access.' : 'Members lose access immediately.', tone: status === 'active' ? 'info' : 'danger', confirmText: status === 'active' ? 'Activate' : 'Suspend', onConfirm: () => setStatus.mutateAsync({ id, status }) })}>
              {status === 'active' ? 'Activate' : 'Suspend'}
            </Button>
            <Button icon={Pencil} onClick={() => navigate(`/admin/businesses/${id}/edit`)}>Edit</Button>
          </>
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'branches', label: 'Branches' }, { value: 'users', label: 'Users', count: members.data?.length }]} />
      {tab === 'overview' && (
        <Card>
          <CardHeader title="Business information" />
          <div className="p-5">
            <InfoList items={[
              { label: 'Owner', value: b.owner?.fullName || b.owner?.name || '—' }, { label: 'Owner email', value: b.owner?.email || '—' },
              { label: 'Address', value: [a.street, a.city, a.country].filter(Boolean).join(', ') || '—' }, { label: 'Currency', value: b.currency },
              { label: 'Timezone', value: b.timezone || '—' }, { label: 'Description', value: b.description || '—' },
              { label: 'Products, sales and revenue', value: 'API not available' },
            ]} />
          </div>
        </Card>
      )}
      {tab === 'branches' && <Card><EmptyState icon={PlugZap} title="API not available" description="The backend does not provide a branches API yet." /></Card>}
      {tab === 'users' && (
        <Card className="overflow-hidden">
          <CardHeader title="Users" subtitle="Staff accounts are managed by the business owner." />
          <DataTable
            rows={members.data || []} loading={members.isLoading} error={members.error} onRetry={members.refetch}
            columns={[
              { key: 'name', header: 'Name', render: (u) => <span className="flex items-center gap-2"><Avatar name={u.name} size="sm" />{u.name}</span> },
              { key: 'email', header: 'Email' },
              { key: 'role', header: 'Role', render: (u) => <Badge tone="indigo">{u.role}</Badge> },
              { key: 'status', header: 'Status', render: (u) => (u.status ? <StatusBadge status={u.status} /> : '—') },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
