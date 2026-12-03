import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { SharedSettingsLink } from '@/components/features/rules-edit/shared-settings-link';
import { loadSeasonPanel } from '@/components/features/season/load-season';
import { SeasonPanel } from '@/components/features/season/season-panel';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('season.index');
  return { title: t('title') };
}

/** Index of the season pages: the "Priority – upcoming seasons" panel of the Dashboard, full page. */
export default async function SeasonIndexPage() {
  const loaded = await loadSeasonPanel();
  const rules = readRuleStatus();
  const t = await getTranslations('season.index');
  const header = <PageHeader title={t('title')} description={t('description')} actions={<SharedSettingsLink unit="seasons" />} />;
  if (loaded.state !== 'ok') return <>{header}<RuleProblemNotice status={rules} /><LoadProblem problem={loaded} /></>;
  return (
    <>
      {header}
      <RuleProblemNotice status={rules} />
      <SeasonPanel panel={loaded.data} jobDisabledReason={jobDisabledReason(rules)} />
    </>
  );
}
