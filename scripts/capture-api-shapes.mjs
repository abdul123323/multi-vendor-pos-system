// Records the SHAPE of your backend's responses (field names and types, not your data).
// Only GET requests are sent, plus login, logout and one deliberately empty login.
//
//   SA_EMAIL=... SA_PASSWORD=... OWNER_EMAIL=... OWNER_PASSWORD=... node scripts/capture-api-shapes.mjs
//
// Writes api-shapes.json. Look through it before sharing.
import { writeFileSync } from 'node:fs';

const BASE = process.env.API_URL || 'http://localhost:5000/api/v1';
const KEEP = new Set(['slug', 'status', 'type', 'key', 'code', 'module', 'success', 'resource', 'action', 'billingInterval']);

const shape = (v, key = '') => {
  if (Array.isArray(v)) {
    if (/permissions/i.test(key) && v.every((x) => typeof x === 'string')) return v;
    return v.length ? [shape(v[0], key), `${v.length} item(s)`] : [];
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x, k)]));
  if (v === null || KEEP.has(key)) return v;
  return typeof v;
};

const out = {};
async function call(label, path, { method = 'GET', body, token, businessId } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(businessId && { 'X-Business-Id': businessId }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  out[label] = { status: res.status, body: shape(json) };
  console.log(res.status, label);
  return json?.data;
}
const login = (who, email, password) => call(`${who} POST /auth/login`, '/auth/login', { method: 'POST', body: { email, password, deviceName: 'shape capture' } });
const firstId = (d) => (Array.isArray(d) ? d[0]?.id ?? d[0]?._id : undefined);

await call('validation error', '/auth/login', { method: 'POST', body: {} });
await call('unauthorised error', '/auth/me');

const { SA_EMAIL, SA_PASSWORD, OWNER_EMAIL, OWNER_PASSWORD } = process.env;

if (OWNER_EMAIL) {
  const session = await login('owner', OWNER_EMAIL, OWNER_PASSWORD);
  const token = session?.accessToken;
  if (token) {
    const me = await call('owner GET /auth/me', '/auth/me', { token });
    const entry = (me?.businesses ?? me?.memberships ?? me?.user?.businesses)?.[0];
    const businessId = process.env.BUSINESS_ID || entry?.business?.id || entry?.businessId || entry?.id;
    if (!businessId) console.log('Could not find your business id in /auth/me. Run again with BUSINESS_ID=...');
    else {
      const get = (path) => call(`owner GET ${path}`, path, { token, businessId });
      for (const p of ['/businesses/current', '/businesses/current/settings', '/businesses/current/onboarding', '/businesses/current/features', '/businesses/current/website', '/permissions', '/permissions/grouped', '/permissions/my-permissions', '/features/available', '/features/enabled', '/subscriptions/current', '/employees/invitations']) await get(p);
      for (const p of ['/roles', '/employees', '/audit-logs']) {
        const id = firstId(await get(p));
        if (id) await call(`owner GET ${p}/:id`, `${p}/${id}`, { token, businessId });
        if (id && p === '/roles') await call('owner GET /roles/:id/permissions', `/roles/${id}/permissions`, { token, businessId });
      }
    }
    await call('owner POST /auth/logout', '/auth/logout', { method: 'POST', token });
  }
}

if (SA_EMAIL) {
  const token = (await login('admin', SA_EMAIL, SA_PASSWORD))?.accessToken;
  if (token) {
    const get = (path) => call(`admin GET ${path}`, path, { token });
    for (const p of ['/auth/me', '/admin/dashboard', '/admin/analytics', '/admin/recent-registrations', '/admin/business-statistics', '/admin/user-statistics', '/admin/roles', '/admin/categories', '/admin/features', '/admin/settings', '/admin/audit-logs', '/business-categories']) await get(p);
    for (const p of ['/admin/businesses', '/admin/users', '/admin/plans', '/admin/subscriptions']) {
      const id = firstId(await get(p));
      if (id && p !== '/admin/plans') await get(`${p}/${id}`);
      if (id && p === '/admin/businesses') await get(`/businesses/${id}/members`);
    }
    await call('admin POST /auth/logout', '/auth/logout', { method: 'POST', token });
  }
}

writeFileSync('api-shapes.json', JSON.stringify(out, null, 2));
console.log('\nWrote api-shapes.json');
