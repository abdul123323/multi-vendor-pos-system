import axiosClient from '@/api/axiosClient';

const body = (r) => r.data;

export const dashboardApi = {
  adminSummary: () => axiosClient.get('/admin/dashboard').then((r) => r.data.data),
  recentRegistrations: () =>
    axiosClient.get('/admin/recent-registrations').then(({ data: { data } }) => (Array.isArray(data) ? data : data?.businesses || [])),

  /** `more` is true when the backend gave no total and the first page is full */
  async teamSize() {
    const res = await axiosClient.get('/employees').then(body);
    const rows = Array.isArray(res.data) ? res.data : res.data?.employees || [];
    const total = res.meta?.total ?? res.meta?.pagination?.total ?? res.pagination?.total ?? res.data?.total;
    return { count: total ?? rows.length, more: total === undefined && rows.length >= 20 };
  },

  async subscription() {
    const { data } = await axiosClient.get('/subscriptions/current').then(body);
    const s = data?.subscription ?? data;
    return { plan: s?.plan?.name || s?.planId?.name || '', status: s?.status || '' };
  },

  async enabledFeatures() {
    const { data } = await axiosClient.get('/features/enabled').then(body);
    const list = Array.isArray(data) ? data : data?.features;
    return Array.isArray(list) ? list.map((f) => (typeof f === 'string' ? f : f.name || f.slug || f.key)).filter(Boolean) : null;
  },
};
