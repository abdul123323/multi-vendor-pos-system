import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Eye, Mail, Pencil, Plus, Power, Send, ShieldCheck, Trash2, UserCheck, UserX, Users, XCircle } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { useTableState } from '@/hooks/useTableState';
import { employeeApi } from '@/services/api/employeeApi';
import { changed } from '@/services/api/shared';
import { useAuthStore } from '@/store/authStore';
import { Avatar, Badge, Card, CardHeader, PageHeader, SearchInput, StatCard, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { formatDate } from '@/utils/helpers';

const inviteSchema = z.object({ email: z.string().trim().email('Enter a valid email'), roleId: z.string().min(1, 'Choose a role'), jobTitle: z.string().trim().optional() });
const editSchema = z.object({ jobTitle: z.string().trim(), employeeCode: z.string().trim() });
const roleSchema = z.object({ roleId: z.string().min(1, 'Choose a role') });

export default function LiveEmployees() {
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user);
  const can = (p) => me?.apiPermissions?.includes(p);
  const list = useQuery({ queryKey: ['live', 'employees', me?.businessId], queryFn: employeeApi.list, meta: { silent: true } });
  const invites = useQuery({ queryKey: ['live', 'invitations', me?.businessId], queryFn: employeeApi.invitations, meta: { silent: true } });
  const roles = useQuery({ queryKey: ['live', 'roles', me?.businessId], queryFn: employeeApi.roles, meta: { silent: true } });
  const [modal, setModal] = useState(null); // { type: 'invite' | 'edit' | 'role', row }

  const data = list.data || [];
  const table = useTableState(data, { searchKeys: ['name', 'email', 'jobTitle', 'employeeCode'], initialSort: 'name' });
  const roleOptions = (roles.data || []).filter((r) => !/owner/.test(r.slug || '')).map((r) => ({ value: r.id, label: r.name || r.slug }));
  const roleName = (r) => r.roleName || roles.data?.find((x) => x.id === r.roleId)?.name || '—';

  const done = () => { setModal(null); list.refetch(); invites.refetch(); };
  const invite = useAppMutation(employeeApi.invite, { success: 'Invitation sent', onSuccess: done });
  const update = useAppMutation(employeeApi.update, { success: 'Employee updated', onSuccess: done });
  const setRole = useAppMutation(employeeApi.setRole, { success: 'Role changed', onSuccess: done });
  const setStatus = useAppMutation(employeeApi.setStatus, { success: 'Status updated', onSuccess: done });
  const remove = useAppMutation(employeeApi.remove, { success: 'Employee removed', onSuccess: done });
  const resend = useAppMutation(employeeApi.resendInvitation, { success: 'Invitation sent again', onSuccess: done });
  const revoke = useAppMutation(employeeApi.revokeInvitation, { success: 'Invitation revoked', onSuccess: done });

  const actions = (r) => {
    const locked = r.isOwner || r.email === me?.email;
    const next = r.status === 'active' ? 'suspended' : 'active';
    return [
      { label: 'View details', icon: Eye, onClick: () => navigate(`/app/employees/${r.id}`) },
      can('employees.update') && { label: 'Edit', icon: Pencil, onClick: () => setModal({ type: 'edit', row: r }) },
      !locked && can('employees.assign_role') && { label: 'Change role', icon: ShieldCheck, onClick: () => setModal({ type: 'role', row: r }) },
      !locked && can('employees.update') && { label: next === 'active' ? 'Activate' : 'Suspend', icon: Power, onClick: () => confirm({ title: `${next === 'active' ? 'Activate' : 'Suspend'} ${r.name}?`, confirmText: 'Confirm', tone: next === 'active' ? 'info' : 'danger', onConfirm: () => setStatus.mutateAsync({ id: r.id, status: next }) }) },
      !locked && can('employees.delete') && { label: 'Remove', icon: Trash2, danger: true, onClick: () => confirm({ title: `Remove ${r.name}?`, message: 'Access ends immediately. The user account itself is not deleted.', confirmText: 'Remove', onConfirm: () => remove.mutateAsync(r.id) }) },
    ].filter(Boolean);
  };

  const columns = [
    { key: 'name', header: 'Employee', sortable: true, render: (r) => (
      <div className="flex items-center gap-3">
        <Avatar name={r.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900 dark:text-white">{r.name}</p>
          <p className="truncate text-xs text-slate-500">{r.email}</p>
        </div>
      </div>
    ) },
    { key: 'roleName', header: 'Role', render: (r) => <Badge tone="indigo">{roleName(r)}</Badge> },
    { key: 'jobTitle', header: 'Job title', render: (r) => r.jobTitle || '—' },
    { key: 'joinedAt', header: 'Joined', sortable: true, render: (r) => (r.joinedAt ? formatDate(r.joinedAt) : '—') },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    { key: '_a', header: '', render: (r) => <RowActions items={actions(r)} /> },
  ];

  const inviteColumns = [
    { key: 'email', header: 'Email' },
    { key: 'roleName', header: 'Role', render: roleName },
    { key: 'expiresAt', header: 'Expires', render: (r) => (r.expiresAt ? formatDate(r.expiresAt) : '—') },
    { key: 'status', header: 'Status', render: (r) => (r.status ? <StatusBadge status={r.status} /> : '—') },
    { key: '_a', header: '', render: (r) => (can('employees.create') && (!r.status || r.status === 'pending' || r.status === 'expired') ? <RowActions items={[
      { label: 'Resend', icon: Send, onClick: () => resend.mutate(r.id) },
      { label: 'Revoke', icon: XCircle, danger: true, onClick: () => confirm({ title: `Revoke invitation for ${r.email}?`, confirmText: 'Revoke', onConfirm: () => revoke.mutateAsync(r.id) }) },
    ]} /> : null) },
  ];

  const count = (fn) => (list.data ? data.filter(fn).length : '—');
  const row = modal?.row;

  return (
    <div className="space-y-6">
      <PageHeader title="Employees" description="Staff accounts and roles." actions={can('employees.create') && <Button icon={Plus} onClick={() => setModal({ type: 'invite' })}>Invite employee</Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Employees" value={list.data ? data.length : '—'} icon={Users} />
        <StatCard label="Active" value={count((u) => u.status === 'active')} icon={UserCheck} tone="green" />
        <StatCard label="Suspended" value={count((u) => u.status === 'suspended')} icon={UserX} tone="red" />
        <StatCard label="Invitations" value={invites.data?.length ?? '—'} icon={Mail} tone="amber" />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search name or email…" className="w-full lg:max-w-xs" />
          <select value={table.filters.status || 'all'} onChange={(e) => table.setFilter('status', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </TableToolbar>
        <DataTable columns={columns} table={table} loading={list.isLoading} error={list.error} onRetry={list.refetch} onRowClick={(r) => navigate(`/app/employees/${r.id}`)} />
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Invitations" subtitle="People who have been invited by email." />
        <DataTable rows={invites.data || []} columns={inviteColumns} loading={invites.isLoading} error={invites.error} onRetry={invites.refetch} />
      </Card>

      <EntityFormModal
        open={modal?.type === 'invite'} onClose={() => setModal(null)} title="Invite employee" submitText="Send invitation" schema={inviteSchema} loading={invite.isPending}
        description={roles.error ? `Roles could not be loaded: ${roles.error.message}` : 'They set their own password from the email link.'}
        fields={[{ name: 'email', label: 'Email', type: 'email', required: true, full: true }, { name: 'roleId', label: 'Role', type: 'select', options: roleOptions, placeholder: 'Choose a role', required: true }, { name: 'jobTitle', label: 'Job title' }]}
        defaultValues={{ email: '', roleId: '', jobTitle: '' }}
        onSubmit={(v) => invite.mutateAsync(v)}
      />
      <EntityFormModal
        open={modal?.type === 'edit'} onClose={() => setModal(null)} title="Edit employee" schema={editSchema} loading={update.isPending}
        fields={[{ name: 'jobTitle', label: 'Job title' }, { name: 'employeeCode', label: 'Employee code' }]}
        defaultValues={{ jobTitle: row?.jobTitle || '', employeeCode: row?.employeeCode || '' }}
        onSubmit={(v) => {
          const data = changed(v, { jobTitle: row.jobTitle, employeeCode: row.employeeCode });
          return Object.keys(data).length ? update.mutateAsync({ id: row.id, data }) : setModal(null);
        }}
      />
      <EntityFormModal
        open={modal?.type === 'role'} onClose={() => setModal(null)} title={`Change role${row ? ` — ${row.name}` : ''}`} schema={roleSchema} loading={setRole.isPending}
        description={roles.error ? `Roles could not be loaded: ${roles.error.message}` : undefined}
        fields={[{ name: 'roleId', label: 'Role', type: 'select', options: roleOptions, placeholder: 'Choose a role', required: true, full: true }]}
        defaultValues={{ roleId: row?.roleId || '' }}
        onSubmit={(v) => setRole.mutateAsync({ id: row.id, roleId: v.roleId })}
      />
    </div>
  );
}
