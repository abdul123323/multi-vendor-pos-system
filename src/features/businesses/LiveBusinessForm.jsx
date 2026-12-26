import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { businessApi, toForm } from '@/services/api/businessApi';
import { changed } from '@/services/api/shared';
import { Card, CardHeader, ErrorState, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/forms/fields';
import { CURRENCIES } from '@/utils/helpers';

const need = (label) => z.string().trim().min(1, `${label} is required`);
const base = { name: need('Business name'), description: z.string().trim(), address: z.string().trim(), city: z.string().trim(), country: z.string().trim() };
const createSchema = z.object({
  ...base,
  address: need('Address'), city: need('City'), country: z.string().trim().length(2, '2-letter code, e.g. PK'),
  currency: need('Currency'), timezone: need('Timezone'), categoryId: need('Category'),
  owner: z.object({ fullName: need('Owner name'), email: z.string().trim().email('Enter a valid email'), phone: need('Phone'), password: z.string().min(8, 'At least 8 characters') }),
});
const EMPTY = { name: '', description: '', address: '', city: '', country: 'PK', currency: 'PKR', timezone: 'Asia/Karachi', categoryId: '', owner: { fullName: '', email: '', phone: '', password: '' } };

export default function LiveBusinessForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const biz = useQuery({ queryKey: ['live', 'admin', 'business', id], queryFn: () => businessApi.get(id), enabled: isEdit, meta: { silent: true }, refetchOnWindowFocus: false });
  const categories = useQuery({ queryKey: ['live', 'categories'], queryFn: businessApi.categories, enabled: !isEdit, meta: { silent: true } });
  const { register, handleSubmit, reset, setError, formState: { errors: e, isDirty } } = useForm({ resolver: zodResolver(isEdit ? z.object(base) : createSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (biz.data) reset(toForm(biz.data));
  }, [biz.data, reset]);

  const create = useAppMutation(businessApi.register, { success: 'Business registered. The owner must verify their email before signing in.', onSuccess: (b) => navigate(b.id ? `/admin/businesses/${b.id}` : '/admin/businesses') });
  const update = useAppMutation(businessApi.update, { success: 'Business updated', onSuccess: () => navigate(`/admin/businesses/${id}`) });

  if (isEdit && biz.isLoading) return <PageSkeleton />;
  if (biz.error) return <ErrorState error={biz.error} onRetry={biz.refetch} />;

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (isEdit) {
        const data = changed(values, toForm(biz.data));
        if (Object.keys(data).length) await update.mutateAsync({ id, data });
      } else {
        const { owner, ...business } = values;
        await create.mutateAsync({ owner, business });
      }
    } catch (err) {
      Object.entries(err?.fieldErrors || {}).forEach(([k, m]) => setError(k.replace(/^business\./, ''), { message: m }));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        breadcrumb={<Link to="/admin/businesses" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Businesses</Link>}
        title={isEdit ? `Edit ${biz.data.name}` : 'Register business'}
        description={isEdit ? 'Update the company profile.' : 'Creates the business and its owner account.'}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" icon={Save} disabled={isEdit && !isDirty} loading={create.isPending || update.isPending}>{isEdit ? 'Save changes' : 'Register business'}</Button>
          </>
        }
      />
      <Card>
        <CardHeader title="Company profile" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Input label="Business name" required error={e.name} {...register('name')} />
          {!isEdit && <Select label="Category" required placeholder={categories.isLoading ? 'Loading…' : 'Choose a category'} options={(categories.data || []).map((c) => ({ value: c.id, label: c.name || c.slug }))} hint={categories.error?.message} error={e.categoryId} {...register('categoryId')} />}
          <Textarea label="Description" rows={2} className="sm:col-span-2" error={e.description} {...register('description')} />
          <Input label="Address" required={!isEdit} error={e.address} {...register('address')} />
          <Input label="City" required={!isEdit} error={e.city} {...register('city')} />
          <Input label="Country" required={!isEdit} error={e.country} {...register('country')} />
          {!isEdit && <Select label="Currency" required options={Object.keys(CURRENCIES).concat(CURRENCIES.PKR ? [] : ['PKR']).map((c) => ({ value: c, label: c }))} error={e.currency} {...register('currency')} />}
          {!isEdit && <Input label="Timezone" required error={e.timezone} {...register('timezone')} />}
        </div>
      </Card>
      {!isEdit && (
        <Card>
          <CardHeader title="Owner account" subtitle="The business owner signs in with these credentials." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Owner name" required error={e.owner?.fullName} {...register('owner.fullName')} />
            <Input label="Owner email" type="email" required error={e.owner?.email} {...register('owner.email')} />
            <Input label="Owner phone" required error={e.owner?.phone} {...register('owner.phone')} />
            <Input label="Password" type="password" required autoComplete="new-password" error={e.owner?.password} {...register('owner.password')} />
          </div>
        </Card>
      )}
    </form>
  );
}
