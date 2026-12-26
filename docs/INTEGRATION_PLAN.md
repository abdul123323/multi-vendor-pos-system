# Backend integration: inspection and status

Source of truth: the `POS SaaS Backend` Postman collection. The backend source was not available.

## 1. Frontend architecture
- React 19, Vite, Tailwind v4, React Router, TanStack Query, Axios, Zustand, React Hook Form + Zod, Recharts.
- Layers: `features/` (pages) → `hooks/useData.js` → `services/*` → mock DB (`services/mock`, `mock-data/`). Services switch on `VITE_USE_MOCK`.
- Layouts: auth, super admin (`/admin`), business (`/app`), POS (`/pos`). Guards in `routes/guards.jsx`.
- State: `authStore`, `posStore` (cart), `uiStore`.
- Auth before this work: mock users with a fake token in localStorage.
- Mock data: `src/mock-data/{catalog,generators,platform}.js`, seeded into localStorage.

## 2. What the backend requires
- Base URL `/api/v1`; responses wrap the payload in `data`.
- Login returns `accessToken` (15 min) and `csrfToken`, and sets an HTTP-only refresh cookie.
- `POST /auth/refresh-token` needs `X-CSRF-Token`. Refresh tokens are single use; reuse revokes the session.
- Business routes need `X-Business-Id`.

## 3. Endpoints per frontend module
| Frontend module | Backend endpoints | Status |
|---|---|---|
| Login, logout, session | `POST /auth/login`, `/auth/logout`, `/auth/refresh-token`, `GET /auth/me`, `GET /permissions/my-permissions`, `GET /businesses/current` | **Connected** |
| Forgot / reset / change password | `POST /auth/forgot-password`, `/auth/reset-password`, `PATCH /auth/change-password` | **Connected** |
| My sessions (no UI yet) | `GET`/`DELETE /auth/sessions`, `DELETE /auth/sessions/:id` | Not used |
| Business dashboard | `GET /employees`, `/subscriptions/current`, `/features/enabled` | **Partly connected**: sales, product and customer cards show "—" |
| Profile page | `GET /auth/me`; super admin name: `PATCH /admin/users/:id` | **Connected**. No route to update phone or photo, or an owner's own name |
| Settings | `PATCH /businesses/current`; `GET`/`PATCH /businesses/current/settings`, `/onboarding`, `/website`, `/features` | Next |
| Employees and roles | `/employees*`, `/roles*`, `/permissions`, `/permissions/grouped` | Next |
| Subscription, features, audit logs | `GET /subscriptions/current`, `/features/available`, `/features/enabled`, `/audit-logs` | Next (no UI for audit logs) |
| Admin dashboard | `GET /admin/dashboard`, `/analytics`, `/recent-registrations`, `/business-statistics`, `/user-statistics` | **Connected** (`dashboard`, `recent-registrations`; the other three not yet) |
| Admin vendor list | `GET /admin/businesses`, `PATCH /admin/businesses/:id/status` | **Connected** |
| Admin businesses (details, create, edit) | `GET`/`PATCH /admin/businesses`, `/:id`, `/:id/status`, `GET /businesses/:id/members`, `POST /businesses/register`, `GET /business-categories` | Next |
| Admin subscriptions | `/admin/plans*`, `/admin/subscriptions*` | Next |
| Admin system settings | `GET`/`PATCH /admin/settings` | **Connected** (two flags) |
| Admin users, categories, features, audit logs | `/admin/users*`, `/admin/categories*`, `/admin/features*`, `/admin/audit-logs` | No UI in the frontend |

## 4. Missing APIs (nothing was faked)
Business dashboard statistics, products, product categories, brands, barcodes, inventory (stock, adjustments, transfers, batches, serials), POS checkout, sales/orders, returns, purchases, suppliers, customers, expenses, branches, business reports, notifications, updating your own profile.

The collection does use `products.*`, `sales.*` and `customers.*` as permission and feature names, but it has no routes for them.

### Partial mismatches to settle when connecting the "Next" rows
- Businesses: no delete endpoint. Backend status is `active/suspended/deactivated`, UI uses `active/inactive`. Registration has no plan, tax or branch fields.
- Business types: the UI has four fixed types, the backend has editable categories.
- Employees: the backend invites by email; the UI creates accounts directly and edits per-user permissions.
- Plans: backend `priceMinor` and `maxEmployees`/`maxCustomRoles`; UI `price` and `maxBranches`/`maxUsers`/`maxProducts`.
- Settings: the documented business settings cover only date/time format, week start, tax-inclusive prices and receipt footer. Platform settings show only two flags.
- Emails: there are endpoints to verify an email and accept an invitation, but the frontend has no pages for them.

## 5. Files changed in this step
- New: `api/adapters.js`, `api/refreshSession.js`, `services/api/authApi.js`, `components/common/SessionGate.jsx`, `features/auth/ApiPendingPage.jsx`, `routes/apiStatus.jsx`, `scripts/capture-api-shapes.mjs`
- Changed: `api/{axiosClient,config,tokenStorage,errorHandler}.js`, `services/authService.js`, `store/{authStore,posStore}.js`, `App.jsx`, `routes/AppRouter.jsx`, `components/layout/{Navbar,Sidebar}.jsx`, `features/auth/{LoginPage,ProfilePage}.jsx`, `vite.config.js`, `.env.example`, `.gitignore`
- Mock services and data are kept. They run only with `VITE_USE_MOCK=true`, and will be removed module by module.

## 6. Unconfirmed assumptions
The collection shows almost no response bodies. These are assumed in `api/adapters.js`, and the error format in `api/errorHandler.js`:
- `/auth/me`: user fields, platform role, list of businesses with their roles
- `/permissions/my-permissions`: a list of permission keys
- `/businesses/current`: business fields
- login and refresh: `data.accessToken` and `data.csrfToken` (this one matches the Postman test scripts)

Run `scripts/capture-api-shapes.mjs` (instructions at the top of the file) to confirm them.

## Status on 2026-12-26 (replaces any older "Next" rows above)

| Module | Endpoints | Status |
|---|---|---|
| Login, logout, refresh, forgot/reset/change password | `/auth/*` | Connected |
| Profile | `GET /auth/me`, super admin name `PATCH /admin/users/:id` | Connected (partial) |
| Business dashboard | current business, subscription, features, employees | Connected (partial) |
| Admin dashboard | `/admin/dashboard`, `/admin/recent-registrations` | Connected |
| Admin businesses: list, status, details, members, edit, register | `/admin/businesses*`, `/businesses/:id/members`, `/businesses/register`, `/business-categories` | Connected |
| Subscriptions and plans | `/admin/plans*`, `/admin/subscriptions*` | Connected |
| System settings | `/admin/settings` | Connected (2 flags) |
| Employees and invitations | `/employees*`, `GET /roles`, `GET /roles/:id/permissions` | Connected |
| Business settings | `/businesses/current`, `/businesses/current/settings` | Connected (partial) |

## Response structures: unconfirmed

The collection has no example responses. Its test scripts confirm only: `data` is an array with `id` for categories, roles, employees, plans, subscriptions and sessions; `data.accessToken`/`csrfToken` on login; `data.business.id` on registration.
**Every other response field name is an assumption**: `/auth/me`, permissions, current business, business settings, employee/invitation/member fields, plan and subscription fields, admin business, dashboard and platform settings.
Assumed request values not shown in the collection: `timeFormat: 24h`, `weekStartsOn: sunday/saturday`, other date formats, plan `status: inactive`, `billingInterval: yearly`, and `name`/`address`/`country`/`currency` on business PATCH.
Run `scripts/capture-api-shapes.mjs` to confirm.

## API exists but the frontend has no page
Email verification, self sign-up, accept invitation, resend verification, sessions, role create/edit/delete, business features toggle, onboarding, website, audit logs, admin users, platform roles, business categories admin, platform features admin, extra admin analytics.

## Missing from the backend
Products, categories, brands, barcodes, inventory, POS checkout, sales, returns, purchases, suppliers, customers, expenses, branches, reports, notifications, own-profile update, photo upload, business delete.

