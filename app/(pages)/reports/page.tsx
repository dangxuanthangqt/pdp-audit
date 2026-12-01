import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadReports } from '@/components/features/rules-reports/load-reports';
import { ReportForm } from '@/components/features/rules-reports/report-form';
import { RuleWrongList } from '@/components/features/rules-reports/rule-wrong-list';
import { Panel } from '@/components/features/shared/panel';
import { readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('reports');
  return { title: t('title') };
}

export default async function ReportsPage() {
  const loaded = await loadReports();
  const t = await getTranslations('reports');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { collections, seasons, ruleWrong } = loaded.data;
  return (
    <>
      {header}
      <RuleProblemNotice status={readRuleStatus()} />
      <Panel title={t('export.title')} hint={t('export.hint')} id="report-export">
        <ReportForm collections={collections} seasons={seasons} />
      </Panel>
      <RuleWrongList items={ruleWrong} />
    </>
  );
}
