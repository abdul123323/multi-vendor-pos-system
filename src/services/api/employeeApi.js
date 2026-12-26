import axiosClient from '@/api/axiosClient';
import { allPages, idOf, rowsOf, unwrap } from './shared';

// Response field names below are unconfirmed, except that lists are arrays with `id`.
const roleOf = (x) => {
  const role = x.role ?? (typeof x.roleId === 'object' ? x.roleId : null);
  return { roleId: idOf(role) || (typeof x.roleId === 'string' ? x.roleId : ''), roleName: role?.name || x.roleName || '', roleSlug: role?.slug || '' };
};

const toEmployee = (e) => {
  const user = e.user ?? (typeof e.userId === 'object' ? e.userId : null) ?? e;
  return {
    id: idOf(e),
    name: user.fullName || user.name || user.email || '—',
    email: user.email || '',
    phone: user.phone || '',
    jobTitle: e.jobTitle || '',
    employeeCode: e.employeeCode || '',
    status: e.status || '',
    isOwner: !!e.isOwner || /owner/.test(roleOf(e).roleSlug),
    joinedAt: e.joinedAt || e.createdAt,
    ...roleOf(e),
  };
};

export const employeeApi = {
  list: async () => (await allPages(axiosClient, '/employees', 'employees')).map(toEmployee),
  get: async (id) => {
    const data = await axiosClient.get(`/employees/${id}`).then(unwrap);
    return toEmployee(rowsOf([data?.employee ?? data], 'employee')[0]);
  },
  update: ({ id, data }) => axiosClient.patch(`/employees/${id}`, data),
  setRole: ({ id, roleId }) => axiosClient.patch(`/employees/${id}/role`, { roleId }),
  setStatus: ({ id, status }) => axiosClient.patch(`/employees/${id}/status`, { status }),
  remove: (id) => axiosClient.delete(`/employees/${id}`),

  invite: ({ email, roleId, jobTitle }) => axiosClient.post('/employees/invite', { email, roleId, ...(jobTitle ? { jobTitle } : {}) }),
  invitations: async () =>
    rowsOf(await axiosClient.get('/employees/invitations').then(unwrap), 'invitations').map((i) => ({
      id: i.id, email: i.email || '—', jobTitle: i.jobTitle || '', status: i.status || '', expiresAt: i.expiresAt, ...roleOf(i),
    })),
  resendInvitation: (invitationId) => axiosClient.post('/employees/resend-invitation', { invitationId }),
  revokeInvitation: (id) => axiosClient.delete(`/employees/invitations/${id}`),

  roles: async () => rowsOf(await axiosClient.get('/roles').then(unwrap), 'roles'),
  rolePermissions: async (id) => {
    const data = await axiosClient.get(`/roles/${id}/permissions`).then(unwrap);
    const list = Array.isArray(data) ? data : data?.permissions;
    if (!Array.isArray(list)) throw new Error('Unrecognised role permissions response from the backend.');
    return list.map((p) => (typeof p === 'string' ? p : p.key || p.slug || p.name));
  },
};
