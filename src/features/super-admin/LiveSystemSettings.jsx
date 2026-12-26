import { Controller, useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { useAppMutation } from '@/hooks/useCrud';
import { adminApi } from '@/services/api/adminApi';
import { Card, CardHeader, ErrorState, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Switch } from '@/components/forms/fields';

const Unavailable = ({ label }) => <Input label={label} value="" placeholder="Not available in the backend" disabled readOnly />;

/** Same layout as the original page. Only the two settings the API documents can be edited. */
export default function LiveSystemSettings() {
  const query = useQuery({ queryKey: ['live', 'admin', 'settings'], queryFn: adminApi.getSettings, meta: { silent: true } });
  const known = typeof query.data?.registrationEnabled === 'boolean' && typeof query.data?.businessApprovalRequired === 'boolean';
  const { control, handleSubmit, formState: { isDirty } } = useForm({
    values: known ? { registrationEnabled: query.data.registrationEnabled, businessApprovalRequired: query.data.businessApprovalRequired } : undefined,
  });
  const save = useAppMutation(adminApi.updateSettings, { success: 'System settings saved', onSuccess: () => query.refetch() });

  if (query.isLoading) return <PageSkeleton />;
  if (query.error || !known) {
    return <ErrorState error={query.error || new Error('Unrecognised /admin/settings response from the backend.')} onRetry={query.refetch} />;
  }

  const sw = (name, label, description) => (
    <Controller name={name} control={control} render={({ field }) => <Switch label={label} description={description} checked={field.value} onChange={field.onChange} />} />
  );

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-6">
      <PageHeader title="System settings" description="Platform-wide configuration that applies to every tenant." actions={<Button type="submit" loading={save.isPending} disabled={!isDirty}>Save changes</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Access" />
          <div className="space-y-5 p-5">
            {sw('registrationEnabled', 'Allow self-registration', 'When off, both registration routes are blocked.')}
            {sw('businessApprovalRequired', 'Require business approval', 'New businesses are not activated automatically.')}
          </div>
        </Card>
        <Card>
          <CardHeader title="General" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {['Platform name', 'Support email', 'Default currency', 'Default plan for new businesses', 'Trial length (days)'].map((l) => <Unavailable key={l} label={l} />)}
          </div>
        </Card>
        <Card>
          <CardHeader title="Security" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Unavailable label="Minimum password length" />
            <Unavailable label="Session timeout (minutes)" />
          </div>
        </Card>
      </div>
    </form>
  );
}
