import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Plus, Power } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { useAppMutation } from '@/hooks/useCrud';
import { useTableState } from '@/hooks/useTableState';
import { adminApi } from '@/services/api/adminApi';
import { Avatar, Card, PageHeader, SearchInput, StatusBadge } from '@/components/common/ui';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { formatDate } from '@/utils/helpers';

export default function LiveBusinessList() {
  const navigate = useNavigate();
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: ['live', 'admin', 'businesses'], queryFn: adminApi.listBusinesses, meta: { silent: true } });
  const table = useTableState(data, { searchKeys: ['name', 'city', 'country'], initialSort: 'createdAt', initialDir: 'desc' });
  const setStatus = useAppMutation(adminApi.setBusinessStatus, { success: 'Business status updated', onSuccess: () => refetch() });

  const toggle = (b) => {
    const status = b.status === 'active' ? 'suspended' : 'active';
    confirm({
      title: `${status === 'active' ? 'Activate' : 'Suspend'} ${b.name}?`,
      message: status === 'active' ? 'Members will regain access.' : 'Members lose access immediately.',
      tone: status === 'active' ? 'info' : 'danger',
      confirmText: status === 'active' ? 'Activate' : 'Suspend',
      onConfirm: () => setStatus.mutateAsync({ id: b.id, status }),
    });
  };

  const columns = [
    {
      key: 'name',
      header: 'Business',
      sortable: true,
      render: (b) => (
        <div className="flex items-center gap-3">
          <Avatar name={b.name} size="sm" className="rounded-lg" />
          <p className="truncate font-medium text-slate-900 dark:text-white">{b.name}</p>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (b) => b.category?.name || b.categoryId?.name || '—' },
    { key: 'city', header: 'Location', render: (b) => [b.city, b.country].filter(Boolean).join(', ') || '—' },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <StatusBadge status={b.status} /> },
    { key: 'createdAt', header: 'Registered', sortable: true, render: (b) => (b.createdAt ? formatDate(b.createdAt) : '—') },
    { key: '_a', header: '', render: (b) => <RowActions items={[{ label: 'View details', icon: Eye, onClick: () => navigate(`/admin/businesses/${b.id}`) }, { label: 'Edit', icon: Pencil, onClick: () => navigate(`/admin/businesses/${b.id}/edit`) }, { label: b.status === 'active' ? 'Suspend' : 'Activate', icon: Power, onClick: () => toggle(b) }]} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Businesses" description="Every tenant registered on the platform." actions={<Button icon={Plus} onClick={() => navigate('/admin/businesses/new')}>Register business</Button>} />
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search name or city…" className="w-full lg:max-w-xs" />
          <select value={table.filters.status || 'all'} onChange={(e) => table.setFilter('status', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </TableToolbar>
        <DataTable onRowClick={(b) => navigate(`/admin/businesses/${b.id}`)} columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} />
      </Card>
    </div>
  );
}
