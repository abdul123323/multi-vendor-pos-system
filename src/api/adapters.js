/**
 * Maps backend responses to the shapes the existing UI expects.
 *
 * The Postman collection documents request bodies but almost no response
 * bodies, so the field names read here are ASSUMPTIONS. They all live in this
 * file. Anything unrecognised throws instead of guessing. Confirm them with
 * scripts/capture-api-shapes.mjs.
 */
import { AppError } from './errorHandler';

const unknownShape = (what) =>
  new AppError(`Unrecognised ${what} response from the backend. Run scripts/capture-api-shapes.mjs to confirm its format.`, { code: 'BAD_SHAPE' });

const idOf = (x) => x?.id || x?._id || null;

/** GET /auth/me */
export function toProfile(data) {
  const user = data?.user ?? data;
  if (!idOf(user) || !user.email) throw unknownShape('/auth/me');

  const platform = data.platformAccess ?? data.platform ?? user.platformAccess ?? user.platformRole ?? null;
  const platformRole = typeof platform === 'string' ? platform : platform?.role?.slug ?? platform?.role ?? platform?.slug ?? null;

  const list = data.businesses ?? data.memberships ?? user.businesses ?? [];
  const memberships = list.map((entry) => {
    const business = entry.business ?? entry;
    const id = idOf(entry.business) || entry.businessId || idOf(entry);
    const role = entry.role ?? business.role;
    if (!id) throw unknownShape('/auth/me businesses');
    return {
      id,
      name: business.name || business.businessName || 'Business',
      roleSlug: typeof role === 'string' ? role : role?.slug || '',
      roleName: typeof role === 'string' ? '' : role?.name || '',
    };
  });

  return {
    user: {
      id: idOf(user),
      name: user.fullName || user.name || user.email,
      email: user.email,
      phone: user.phone || '',
      lastLoginAt: user.lastLoginAt,
      joinedAt: user.createdAt,
    },
    platformRole: platformRole ? String(platformRole) : null,
    memberships,
  };
}

/** GET /businesses/current */
export function toBusiness(data) {
  const b = data?.business ?? data;
  if (!idOf(b) || !b.name) throw unknownShape('/businesses/current');
  const category = b.category ?? b.categoryId;
  return {
    id: idOf(b),
    name: b.name,
    currency: b.currency || 'USD',
    timezone: b.timezone,
    status: b.status,
    description: b.description || '',
    categoryName: category?.name || '',
    address: typeof b.address === 'object' && b.address ? b.address : { street: b.address || '', city: b.city || '', country: b.country || '' },
  };
}

/** GET /permissions/my-permissions */
export function toPermissionKeys(data) {
  const list = Array.isArray(data) ? data : data?.permissions;
  if (!Array.isArray(list)) throw unknownShape('/permissions/my-permissions');
  return list.map((p) => (typeof p === 'string' ? p : p.key || p.slug || p.name));
}

/** Backend permission keys ("employees.view") → the UI's keys in utils/constants.js */
export function toUiPermissions(keys) {
  const has = (k) => keys.includes(k);
  const writes = (m) => ['create', 'update', 'delete', 'manage', 'adjust'].some((a) => has(`${m}.${a}`));
  const rules = {
    'dashboard.view': true,
    'pos.use': has('sales.create'),
    'products.view': has('products.view'),
    'products.manage': writes('products'),
    'barcode.manage': writes('products'),
    'inventory.view': has('inventory.view'),
    'inventory.manage': writes('inventory'),
    'sales.view': has('sales.view'),
    'sales.refund': has('sales.refund'),
    'purchases.view': has('purchases.view'),
    'purchases.manage': writes('purchases'),
    'suppliers.manage': has('suppliers.view'),
    'customers.manage': has('customers.view'),
    'expenses.manage': has('expenses.view'),
    'employees.manage': has('employees.view'),
    'branches.manage': has('branches.view'),
    'reports.view': has('reports.view'),
    'settings.manage': has('business.update'),
  };
  return Object.keys(rules).filter((k) => rules[k]);
}
