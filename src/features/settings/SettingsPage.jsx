import { useSearchParams } from 'react-router-dom';
import { API_CONFIG } from '@/api/config';
import LiveSettings from './LiveSettings';
import { SECTIONS, SettingsLayout } from './SettingsLayout';
import { ErrorState, Skeleton, Card } from '@/components/common/ui';
import { useCurrentBusiness, useSettings } from '@/hooks/useData';
import { useActiveBranch } from '@/hooks/useBranch';
import { useMoney } from '@/hooks/useLookups';
import {
  BarcodeSection, BranchSection, BusinessProfileSection, CurrencySection, InvoiceSection, NotificationSection,
  ReceiptSection, StoreSection, TaxSection, ThemeSection, UserSection,
} from './sections';

function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some((s) => s.value === params.get('section')) ? params.get('section') : 'business';
  const settingsQ = useSettings();
  const businessQ = useCurrentBusiness();
  const { branch } = useActiveBranch();
  const money = useMoney();

  const settings = settingsQ.data;
  const business = businessQ.data;
  const needsSettings = !['business', 'currency', 'branches', 'user', 'theme'].includes(section);
  const needsBusiness = ['business', 'currency', 'receipt'].includes(section);
  const loading = (needsSettings && settingsQ.isLoading) || (needsBusiness && businessQ.isLoading);
  const error = (needsSettings && settingsQ.error) || (needsBusiness && businessQ.error);

  const go = (value) => setParams({ section: value }, { replace: true });

  const render = () => {
    switch (section) {
      case 'business': return <BusinessProfileSection business={business} />;
      case 'store': return <StoreSection settings={settings} />;
      case 'branches': return <BranchSection />;
      case 'currency': return <CurrencySection business={business} />;
      case 'tax': return <TaxSection settings={settings} money={money} />;
      case 'invoice': return <InvoiceSection settings={settings} />;
      case 'receipt': return <ReceiptSection settings={settings} business={business} />;
      case 'barcode': return <BarcodeSection settings={settings} money={money} />;
      case 'user': return <UserSection branchName={branch?.name} />;
      case 'notifications': return <NotificationSection settings={settings} />;
      case 'theme': return <ThemeSection />;
      default: return null;
    }
  };

  return (
    <SettingsLayout section={section} go={go}>
          {error ? (
            <Card><ErrorState error={error} onRetry={() => { settingsQ.refetch(); businessQ.refetch(); }} /></Card>
          ) : loading ? (
            <Card className="space-y-4 p-5">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          ) : (
            <div key={section}>{render()}</div>
          )}
    </SettingsLayout>
  );
}

export default API_CONFIG.useMock ? SettingsPage : LiveSettings;
