import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ROLE_PERMISSIONS, ROLES } from '@/utils/constants';
import { registerTenantProvider } from '@/api/axiosClient';
import { usePosStore } from './posStore';

export const getUserPermissions = (user) => {
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return ['*'];
  return Array.isArray(user.permissions) ? user.permissions : ROLE_PERMISSIONS[user.role] || [];
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      business: null,
      activeBranchId: null,
      isAuthenticated: false,

      businesses: [],
      activeBusinessId: null,

      setSession: ({ user, business, businesses = [] }) => {
        if (business) usePosStore.getState().bindTenant(business.id);
        set({
          user,
          business: business || null,
          businesses,
          activeBusinessId: business?.id || null,
          isAuthenticated: true,
          activeBranchId: user.branchId || null,
        });
      },
      setActiveBusiness: (activeBusinessId) => set({ activeBusinessId }),
      updateUser: (patch) => set({ user: { ...get().user, ...patch } }),
      setBusiness: (business) => set({ business }),
      setActiveBranch: (activeBranchId) => set({ activeBranchId }),
      logout: () => set({ user: null, business: null, businesses: [], isAuthenticated: false, activeBranchId: null }),

      can: (perm) => {
        const perms = getUserPermissions(get().user);
        return perms.includes('*') || perms.includes(perm);
      },
    }),
    { name: 'rp-auth', partialize: (s) => ({ user: s.user, business: s.business, activeBranchId: s.activeBranchId, businesses: s.businesses, activeBusinessId: s.activeBusinessId, isAuthenticated: s.isAuthenticated }) },
  ),
);

registerTenantProvider(() => useAuthStore.getState().activeBusinessId);

/** Hook form: returns a boolean for a permission key (re-renders on user change) */
export const usePermission = (perm) =>
  useAuthStore((s) => {
    const perms = getUserPermissions(s.user);
    return perms.includes('*') || perms.includes(perm);
  });
