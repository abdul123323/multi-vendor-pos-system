import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { PlugZap } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { businessApi, toForm } from '@/services/api/businessApi';
import { changed } from '@/services/api/shared';
import { useAuthStore } from '@/store/authStore';
import { Card, EmptyState, ErrorState, PageSkeleton } from '@/components/common/ui';
import { Input, Select, Switch, Textarea } from '@/components/forms/fields';
import { CURRENCIES } from '@/utils/helpers';
import { Grid, SettingsCard, SwitchGroup } from './SettingsForm';
import { SECTIONS, SettingsLayout } from './SettingsLayout';
import { ThemeSection, UserSection } from './sections';

const Unavailable = ({ title, description }) => (
  <SettingsCard title={title}><EmptyState icon={PlugZap} title="API not available" description={description} /></SettingsCard>
);

/** Loads one record, saves only the fields the user changed, then reloads it from the server */
function useRecordForm({ key, load, pick, save, onLoaded }) {
  const query = useQuery({ queryKey: key, queryFn: load, meta: { silent: true }, refetchOnWindowFocus: false });
  const form = useForm({ defaultValues: pick({}) });
  useEffect(() => {
    if (!query.data) return;
    form.reset(pick(query.data));
    onLoaded?.(query.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);
  const mutation = useAppMutation(save, { success: 'Settings saved', onSuccess: () => query.refetch() });
  const onSubmit = (values) => {
    const data = changed(values, pick(query.data));
    if (Object.keys(data).length) mutation.mutate(data);
  };
  return { query, form, onSubmit, saving: mutation.isPending };
}

const gate = (query, node) => (query.isLoading ? <PageSkeleton /> : query.error ? <Card><ErrorState error={query.error} onRetry={query.refetch} /></Card> : node);

function BusinessSection({ currencyOnly }) {
  const setBusiness = useAuthStore((s) => s.setBusiness);
  const businessId = useAuthStore((s) => s.user?.businessId);
  const { query, form, onSubmit, saving } = useRecordForm({
    key: ['live', 'business', businessId],
    load: businessApi.current,
    pick: currencyOnly ? (b) => ({ currency: b.currency || 'PKR' }) : toForm,
    save: businessApi.updateCurrent,
    onLoaded: (b) => setBusiness(b),
  });
  const { register } = form;

  if (currencyOnly) {
    const codes = [...new Set([query.data?.currency, ...Object.keys(CURRENCIES)].filter(Boolean))];
    return gate(query, (
      <SettingsCard title="Currency" description="Used for prices, totals and reports throughout the business." form={form} onSubmit={onSubmit} saving={saving}>
        <Select label="Business currency" className="sm:max-w-xs" options={codes.map((c) => ({ value: c, label: c }))} {...register('currency')} />
      </SettingsCard>
    ));
  }
  return gate(query, (
    <SettingsCard title="Business profile" description="Shown on invoices, receipts and reports." form={form} onSubmit={onSubmit} saving={saving}>
      <Grid>
        <Input label="Business name" required {...register('name', { required: true })} />
        <Input label="City" {...register('city')} />
        <Input label="Address" {...register('address')} />
        <Input label="Country" {...register('country')} />
      </Grid>
      <Textarea label="Description" rows={3} {...register('description')} />
      <p className="text-xs text-slate-500">Logo, email, phone, website and tax number: API not available.</p>
    </SettingsCard>
  ));
}

const pickSettings = (s) => ({
  dateFormat: s.dateFormat || '', timeFormat: s.timeFormat || '', weekStartsOn: s.weekStartsOn || '',
  pricesIncludeTax: !!s.pricesIncludeTax, receiptFooter: s.receiptFooter || '',
});
// Keeps whatever value the server holds selectable, even if it is not in our list
const withCurrent = (list, current) => [...new Set([current, ...list].filter(Boolean))].map((v) => ({ value: v, label: v }));

function PreferenceSection({ section }) {
  const businessId = useAuthStore((s) => s.user?.businessId);
  const { query, form, onSubmit, saving } = useRecordForm({ key: ['live', 'business-settings', businessId], load: businessApi.settings, pick: pickSettings, save: businessApi.updateSettings });
  const { register, control } = form;
  const props = { form, onSubmit, saving };
  const s = query.data || {};

  if (section === 'store') {
    return gate(query, (
      <SettingsCard title="Store settings" description="Date and time preferences." {...props}>
        <Grid cols={3}>
          <Select label="Date format" placeholder="Not set" options={withCurrent(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'], s.dateFormat)} {...register('dateFormat')} />
          <Select label="Time format" placeholder="Not set" options={withCurrent(['12h', '24h'], s.timeFormat)} {...register('timeFormat')} />
          <Select label="Week starts on" placeholder="Not set" options={withCurrent(['monday', 'sunday', 'saturday'], s.weekStartsOn)} {...register('weekStartsOn')} />
        </Grid>
        <p className="text-xs text-slate-500">Negative stock, required customer, payment method and quick cash buttons: API not available.</p>
      </SettingsCard>
    ));
  }
  if (section === 'tax') {
    return gate(query, (
      <SettingsCard title="Tax settings" description="How selling prices are treated." {...props}>
        <SwitchGroup>
          <Controller name="pricesIncludeTax" control={control} render={({ field }) => <Switch label="Selling prices include tax" checked={field.value} onChange={field.onChange} />} />
        </SwitchGroup>
        <p className="text-xs text-slate-500">Tax name and default rate: API not available.</p>
      </SettingsCard>
    ));
  }
  return gate(query, (
    <SettingsCard title="Receipt settings" description="Text printed on POS receipts." {...props}>
      <Textarea label="Receipt footer" rows={3} {...register('receiptFooter')} />
      <p className="text-xs text-slate-500">Header, paper width and print options: API not available.</p>
    </SettingsCard>
  ));
}

export default function LiveSettings() {
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some((s) => s.value === params.get('section')) ? params.get('section') : 'business';

  const content = {
    business: <BusinessSection />,
    currency: <BusinessSection currencyOnly />,
    store: <PreferenceSection section="store" />,
    tax: <PreferenceSection section="tax" />,
    receipt: <PreferenceSection section="receipt" />,
    branches: <Unavailable title="Branch settings" description="The backend does not provide a branches API yet." />,
    invoice: <Unavailable title="Invoice settings" description="The backend does not provide invoice settings yet." />,
    barcode: <Unavailable title="Barcode & Labels" description="The backend does not provide barcode settings yet." />,
    notifications: <Unavailable title="Notification settings" description="The backend does not provide notification settings yet." />,
    user: <UserSection />,
    theme: <ThemeSection />,
  };

  return (
    <SettingsLayout section={section} go={(value) => setParams({ section: value }, { replace: true })}>
      <div key={section}>{content[section]}</div>
    </SettingsLayout>
  );
}
