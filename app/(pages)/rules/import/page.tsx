import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ImportFlow } from '@/components/features/rules-edit/import/import-flow';
import { loadRulesState } from '@/components/features/rules-edit/load-rules-state';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rulesEdit');
  return { title: t('entry.import') };
}

/**
 * /rules/import: change many rules at once with a file, in four steps (choose, check, review, apply). It is not a fifth
 * tab of the Rules pages, so the header is its own, with the trail Dashboard › Rules › this page. The state banner of the
 * rules shows here too, but never blocks the flow: importing is the way out of empty or broken rules.
 */
export default async function RulesImportPage() {
  const t = await getTranslations('rulesEdit');
  const tSection = await getTranslations('shell.sections');
  const tRules = await getTranslations('rules');
  const loaded = await loadRulesState();
  const crumbs = [{ label: tSection('dashboard'), href: '/' }, { label: tRules('title'), href: '/rules' }, { label: t('entry.import') }];
  return (
    <>
      <PageHeader title={t('entry.import')} description={t('page.description')} crumbs={crumbs} />
      {loaded.state === 'ok' ? <RulesStateBanner state={loaded.data} /> : <LoadProblem problem={loaded} />}
      <ImportFlow />
    </>
  );
}
