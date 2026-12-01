import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadSettings } from '@/components/features/settings/load-settings';
import { SettingsPanels } from '@/components/features/settings/settings-view';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

export default async function SettingsPage() {
  const loaded = await loadSettings();
  const t = await getTranslations('settings');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;
  return <>{header}<SettingsPanels view={loaded.data} /></>;
}
