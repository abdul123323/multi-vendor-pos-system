import axiosClient from '@/api/axiosClient';
import { toBusiness, toPermissionKeys, toProfile, toUiPermissions } from '@/api/adapters';
import { AppError } from '@/api/errorHandler';
import { tokenStorage } from '@/api/tokenStorage';
import { useAuthStore } from '@/store/authStore';

const unwrap = (r) => r.data.data;

/** Builds { user, business, businesses } for the signed-in account */
async function loadSession() {
  const { user, platformRole, memberships } = toProfile(await axiosClient.get('/auth/me').then(unwrap));

  if (platformRole) {
    return { user: { ...user, role: 'super_admin', roleLabel: platformRole.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) }, business: null, businesses: [] };
  }
  if (!memberships.length) throw new AppError('This account is not a member of any business.', { status: 403 });

  const wanted = useAuthStore.getState().activeBusinessId;
  const current = memberships.find((m) => m.id === wanted) || memberships[0];
  const headers = { 'X-Business-Id': current.id };

  const keys = toPermissionKeys(await axiosClient.get('/permissions/my-permissions', { headers }).then(unwrap));
  // Some roles may not hold business.view
  const business = keys.includes('business.view')
    ? toBusiness(await axiosClient.get('/businesses/current', { headers }).then(unwrap))
    : { id: current.id, name: current.name, currency: 'USD', address: {} };

  const isOwner = /owner/.test(current.roleSlug);
  return {
    user: {
      ...user,
      businessId: current.id,
      role: isOwner ? 'business_owner' : current.roleSlug || 'member',
      roleLabel: current.roleName || (isOwner ? 'Business Owner' : 'Staff'),
      apiPermissions: keys,
      permissions: toUiPermissions(keys),
    },
    business,
    businesses: memberships,
  };
}

/** Same method names as the mock authService, so the pages are unchanged */
export const authApi = {
  async login({ email, password, remember = true }) {
    const data = await axiosClient.post('/auth/login', { email, password, deviceName: 'RetailPro Web' }).then(unwrap);
    tokenStorage.setTokens({ accessToken: data.accessToken, csrfToken: data.csrfToken, remember });
    try {
      return { ...(await loadSession()), accessToken: data.accessToken };
    } catch (error) {
      await axiosClient.post('/auth/logout').catch(() => {});
      tokenStorage.clear();
      throw error;
    }
  },

  logout: () => axiosClient.post('/auth/logout'),

  me: loadSession,

  async forgotPassword({ email }) {
    await axiosClient.post('/auth/forgot-password', { email });
    return { message: `If an account exists for ${email}, a reset link has been sent.` };
  },

  async resetPassword({ token, password }) {
    await axiosClient.post('/auth/reset-password', { token, password });
    return { message: 'Password has been reset. You can now sign in.' };
  },

  async changePassword({ currentPassword, newPassword }) {
    await axiosClient.patch('/auth/change-password', { currentPassword, newPassword });
    return { message: 'Password updated' };
  },

  async fetchProfile() {
    return toProfile(await axiosClient.get('/auth/me').then(unwrap)).user;
  },

  /**
   * There is no "update my profile" route. Platform admins can use the admin
   * user route on their own record; it documents `fullName` only.
   */
  async updateProfile({ name }) {
    const { user } = useAuthStore.getState();
    if (user?.role !== 'super_admin') {
      throw new AppError('The backend has no endpoint for updating your own profile.', { code: 'NO_ENDPOINT' });
    }
    await axiosClient.patch(`/admin/users/${user.id}`, { fullName: name });
    return authApi.fetchProfile(); // show what the server actually saved
  },
};
