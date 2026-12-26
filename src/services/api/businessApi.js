import axios from 'axios';
import axiosClient from '@/api/axiosClient';
import { API_CONFIG } from '@/api/config';
import { toBusiness } from '@/api/adapters';
import { normalizeError } from '@/api/errorHandler';
import { allPages, badShape, idOf, rowsOf, unwrap } from './shared';

/** Flat form values. Whether PATCH accepts name, address and country is unconfirmed (only description and city are documented). */
export const toForm = (b) => ({
  name: b.name || '', description: b.description || '', address: b.address?.street || '', city: b.address?.city || '', country: b.address?.country || '',
});

const readBusiness = (data) => {
  const raw = data?.business ?? data;
  return { ...toBusiness(data), createdAt: raw.createdAt, owner: raw.owner ?? (typeof raw.ownerId === 'object' ? raw.ownerId : null) };
};

export const businessApi = {
  // Signed-in business member
  current: async () => readBusiness(await axiosClient.get('/businesses/current').then(unwrap)),
  updateCurrent: (data) => axiosClient.patch('/businesses/current', data),
  settings: async () => {
    const data = await axiosClient.get('/businesses/current/settings').then(unwrap);
    const settings = data?.settings ?? data;
    if (!settings || typeof settings !== 'object') throw badShape('business settings');
    return settings;
  },
  updateSettings: (data) => axiosClient.patch('/businesses/current/settings', data),

  // Super admin
  get: async (id) => readBusiness(await axiosClient.get(`/admin/businesses/${id}`).then(unwrap)),
  update: ({ id, data }) => axiosClient.patch(`/admin/businesses/${id}`, data),
  members: async (id) =>
    (await allPages(axiosClient, `/businesses/${id}/members`, 'members')).map((m) => {
      const user = m.user ?? (typeof m.userId === 'object' ? m.userId : null) ?? m;
      const role = m.role ?? m.roleId;
      return { id: m.id, name: user.fullName || user.name || user.email || '—', email: user.email || '—', role: role?.name || (typeof m.role === 'string' ? m.role : '—'), status: m.status || '' };
    }),
  categories: async () => rowsOf(await axiosClient.get('/business-categories').then(unwrap), 'categories'),

  /**
   * Public registration. Sent without the admin's token or cookie, so the new
   * owner account is the one in the form and the admin session is untouched.
   */
  async register(body) {
    try {
      const data = await axios.post(`${API_CONFIG.baseURL}/businesses/register`, body, { timeout: API_CONFIG.timeout, withCredentials: false }).then(unwrap);
      return { id: idOf(data?.business) };
    } catch (error) {
      throw normalizeError(error);
    }
  },
};
