import axiosClient from '@/api/axiosClient';

const unwrap = (r) => r.data.data;

export const adminApi = {
  getSettings: () => axiosClient.get('/admin/settings').then(unwrap).then((d) => d?.settings ?? d),
  updateSettings: (flags) => axiosClient.patch('/admin/settings', flags).then(unwrap),

  /** Reads every page (documented `page` and `limit` params) so search and sorting cover all vendors */
  async listBusinesses() {
    const all = new Map();
    for (let page = 1; page <= 100; page += 1) {
      const data = await axiosClient.get('/admin/businesses', { params: { page, limit: 20 } }).then(unwrap);
      const rows = Array.isArray(data) ? data : data?.businesses || data?.items;
      if (!rows) throw new Error('Unrecognised /admin/businesses response from the backend.');
      const before = all.size;
      rows.forEach((b) => all.set(b.id || b._id, { ...b, id: b.id || b._id }));
      if (rows.length < 20 || all.size === before) break;
    }
    return [...all.values()];
  },

  setBusinessStatus: ({ id, status }) =>
    axiosClient.patch(`/admin/businesses/${id}/status`, status === 'active' ? { status } : { status, reason: 'Suspended by super admin' }),
};
