import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { useTableState } from '@/hooks/useTableState';
import { subscriptionApi } from '@/services/api/subscriptionApi';
import { adminApi } from '@/services/api/adminApi';
import { changed } from '@/services/api/shared';
import { Badge, Card, CardHeader, EmptyState, ErrorState, PageHeader, SearchInput, Skeleton, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { formatDate } from '@/utils/helpers';

const planSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes'),
  description: z.string().trim(),
  price: z.number({ error: 'Enter a price' }).min(0),
  currency: z.string().trim().length(3, '3-letter code'),
  billingInterval: z.string().min(1),
  maxEmployees: z.number().int().min(0).or(z.nan()),
  maxCustomRoles: z.number().int().min(0).or(z.nan()),
  status: z.string(),
  featuresText: z.string(),
});
const options = (values) => [...new Set(values.filter(Boolean))].map((v) => ({ value: v, label: v }));

const planForm = (p) => ({
  name: p?.name || '', slug: p?.slug || '', description: p?.description || '', price: (p?.priceMinor ?? 0) / 100, currency: p?.currency || 'USD',
  billingInterval: p?.billingInterval || 'monthly', maxEmployees: p?.limits?.maxEmployees ?? NaN, maxCustomRoles: p?.limits?.maxCustomRoles ?? NaN,
  status: p?.status || 'active', featuresText: (p?.features || []).join('\n'),
});
const planBody = (v, plan) => ({
  name: v.name, slug: v.slug, description: v.description, priceMinor: Math.round(v.price * 100), currency: v.currency.toUpperCase(), billingInterval: v.billingInterval, status: v.status,
  features: v.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
  limits: { ...plan?.limits, ...(Number.isNaN(v.maxEmployees) ? {} : { maxEmployees: v.maxEmployees }), ...(Number.isNaN(v.maxCustomRoles) ? {} : { maxCustomRoles: v.maxCustomRoles }) },
});
const price = (p) => (typeof p?.priceMinor === 'number' ? `${p.currency || ''} ${(p.priceMinor / 100).toLocaleString()}` : '—');

export default function LiveSubscriptions() {
  const navigate = useNavigate();
  const plans = useQuery({ queryKey: ['live', 'admin', 'plans'], queryFn: subscriptionApi.plans, meta: { silent: true } });
  const subs = useQuery({ queryKey: ['live', 'admin', 'subscriptions'], queryFn: subscriptionApi.subscriptions, meta: { silent: true } });
  const businesses = useQuery({ queryKey: ['live', 'admin', 'businesses'], queryFn: adminApi.listBusinesses, meta: { silent: true } });
  const [editing, setEditing] = useState(null);
  const [sub, setSub] = useState(null);

  const planMap = Object.fromEntries((plans.data || []).map((p) => [p.id, p]));
  const names = Object.fromEntries((businesses.data || []).map((b) => [b.id, b.name]));
  const rows = (subs.data || []).map((s) => ({ ...s, businessName: s.businessName || names[s.businessId] || s.businessId, planName: s.planName || planMap[s.planId]?.name || '—' }));
  const table = useTableState(rows, { searchKeys: ['businessName', 'planName'], initialSort: 'businessName' });

  const done = () => { setEditing(null); setSub(null); plans.refetch(); subs.refetch(); };
  const create = useAppMutation(subscriptionApi.createPlan, { success: 'Plan created', onSuccess: done });
  const update = useAppMutation(subscriptionApi.updatePlan, { success: 'Plan updated', onSuccess: done });
  const remove = useAppMutation(subscriptionApi.removePlan, { success: 'Plan deleted', onSuccess: done });
  const updateSub = useAppMutation(subscriptionApi.updateSubscription, { success: 'Subscription updated', onSuccess: done });

  const savePlan = (v) => {
    if (!editing.id) return create.mutateAsync(planBody(v, editing));
    const data = changed(planBody(v, editing), planBody(planForm(editing), editing));
    return Object.keys(data).length ? update.mutateAsync({ id: editing.id, data }) : setEditing(null);
  };
  const saveSub = (v) => {
    const data = changed(v, { planId: sub.planId, status: sub.status, billingInterval: sub.billingInterval, autoRenew: !!sub.autoRenew });
    return Object.keys(data).length ? updateSub.mutateAsync({ id: sub.id, data }) : setSub(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Subscriptions" description="Subscription plans and the plan each business is on." actions={<Button icon={Plus} onClick={() => setEditing({})}>New plan</Button>} />

      {plans.error ? (
        <Card><ErrorState error={plans.error} onRetry={plans.refetch} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {plans.isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72" />)}
          {plans.data?.length === 0 && <Card className="md:col-span-3"><EmptyState title="No plans yet" /></Card>}
          {plans.data?.map((p) => {
            const count = rows.filter((s) => s.planId === p.id).length;
            return (
              <Card key={p.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{p.name}</h3>
                    <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{price(p)}<span className="text-sm font-normal text-slate-500"> / {p.billingInterval || '—'}</span></p>
                  </div>
                  {p.status && <StatusBadge status={p.status} />}
                </div>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  {p.features.map((f) => <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" />{f}</li>)}
                </ul>
                <div className="mt-5 flex items-center justify-between border-t pt-4">
                  <Badge tone="indigo">{subs.data ? count : '—'} business{count === 1 ? '' : 'es'}</Badge>
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Edit plan" onClick={() => setEditing(p)} />
                    <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete plan" onClick={() => confirm({ title: `Delete ${p.name}?`, message: 'This plan will no longer be available.', confirmText: 'Delete', onConfirm: () => remove.mutateAsync(p.id) })} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader title="Subscription overview" subtitle="Plan and billing status per business" />
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search business or plan…" className="lg:w-72" />
        </TableToolbar>
        <DataTable
          table={table} loading={subs.isLoading} error={subs.error} onRetry={subs.refetch}
          onRowClick={(r) => r.businessId && navigate(`/admin/businesses/${r.businessId}`)}
          columns={[
            { key: 'businessName', header: 'Business', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.businessName || '—'}</span> },
            { key: 'planName', header: 'Plan' },
            { key: 'price', header: 'Price', render: (r) => price(planMap[r.planId]) },
            { key: 'status', header: 'Billing', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'renewsAt', header: 'Renews / expires', sortable: true, render: (r) => (r.renewsAt ? formatDate(r.renewsAt) : '—') },
            { key: '_a', header: '', render: (r) => <RowActions items={[{ label: 'Change subscription', icon: Pencil, onClick: () => setSub(r) }]} /> },
          ]}
        />
      </Card>

      <EntityFormModal
        open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit plan' : 'New subscription plan'} schema={planSchema} loading={create.isPending || update.isPending}
        fields={[
          { name: 'name', label: 'Plan name', required: true }, { name: 'slug', label: 'Slug', required: true, hint: 'e.g. starter' },
          { name: 'price', label: 'Price', type: 'number', required: true }, { name: 'currency', label: 'Currency', required: true },
          { name: 'billingInterval', label: 'Billing interval', type: 'select', options: options([editing?.billingInterval, 'monthly', 'yearly']) },
          { name: 'status', label: 'Status', type: 'select', options: options([editing?.status, 'active', 'inactive']) },
          { name: 'maxEmployees', label: 'Max employees', type: 'number' }, { name: 'maxCustomRoles', label: 'Max custom roles', type: 'number' },
          { name: 'description', label: 'Description', type: 'textarea' }, { name: 'featuresText', label: 'Feature slugs (one per line)', type: 'textarea' },
        ]}
        defaultValues={planForm(editing)}
        onSubmit={savePlan}
      />
      <EntityFormModal
        open={!!sub} onClose={() => setSub(null)} title={`Change subscription${sub ? ` — ${sub.businessName}` : ''}`} loading={updateSub.isPending}
        schema={z.object({ planId: z.string().min(1, 'Choose a plan'), status: z.string(), billingInterval: z.string(), autoRenew: z.boolean() })}
        fields={[
          { name: 'planId', label: 'Plan', type: 'select', options: (plans.data || []).map((p) => ({ value: p.id, label: p.name })), placeholder: 'Choose a plan' },
          { name: 'status', label: 'Status', type: 'select', options: options([sub?.status, 'active']) },
          { name: 'billingInterval', label: 'Billing interval', type: 'select', options: options([sub?.billingInterval, 'monthly', 'yearly']) },
          { name: 'autoRenew', label: 'Renew automatically', type: 'switch' },
        ]}
        defaultValues={{ planId: sub?.planId || '', status: sub?.status || 'active', billingInterval: sub?.billingInterval || 'monthly', autoRenew: !!sub?.autoRenew }}
        onSubmit={saveSub}
      />
    </div>
  );
}
