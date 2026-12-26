import axiosClient from '@/api/axiosClient';
import { allPages, idOf, rowsOf, unwrap } from './shared';

export const subscriptionApi = {
  plans: async () =>
    rowsOf(await axiosClient.get('/admin/plans').then(unwrap), 'plans').map((p) => ({
      ...p,
      features: (p.features || []).map((f) => (typeof f === 'string' ? f : f.slug || f.name)),
      limits: p.limits || {},
    })),
  createPlan: (data) => axiosClient.post('/admin/plans', data),
  updatePlan: ({ id, data }) => axiosClient.patch(`/admin/plans/${id}`, data),
  removePlan: (id) => axiosClient.delete(`/admin/plans/${id}`),

  subscriptions: async () =>
    (await allPages(axiosClient, '/admin/subscriptions', 'subscriptions')).map((s) => {
      const business = s.business ?? (typeof s.businessId === 'object' ? s.businessId : null);
      const plan = s.plan ?? (typeof s.planId === 'object' ? s.planId : null);
      return {
        id: s.id,
        businessId: idOf(business) || (typeof s.businessId === 'string' ? s.businessId : ''),
        businessName: business?.name || '',
        planId: idOf(plan) || (typeof s.planId === 'string' ? s.planId : ''),
        planName: plan?.name || '',
        status: s.status || '',
        billingInterval: s.billingInterval || '',
        autoRenew: s.autoRenew,
        renewsAt: s.currentPeriodEnd || s.renewsAt || s.endDate,
      };
    }),
  updateSubscription: ({ id, data }) => axiosClient.patch(`/admin/subscriptions/${id}`, data),
};
