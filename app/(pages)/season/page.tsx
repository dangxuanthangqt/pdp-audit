import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadSeasonPanel } from '@/components/features/season/load-season';
import { SeasonPanel } from '@/components/features/season/season-panel';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Season' };

/** Index of the season pages: the "Priority – upcoming seasons" panel of the Dashboard, full page. */
export default async function SeasonIndexPage() {
  const loaded = await loadSeasonPanel();
  const rules = readRuleStatus();
  const header = <PageHeader title="Season" description="Các dịp sắp tới trong 90 ngày và việc cần kiểm tra cho từng dịp." />;
  if (loaded.state !== 'ok') return <>{header}<RuleProblemNotice status={rules} /><LoadProblem problem={loaded} /></>;
  return (
    <>
      {header}
      <RuleProblemNotice status={rules} />
      <SeasonPanel panel={loaded.data} jobDisabledReason={jobDisabledReason(rules)} />
    </>
  );
}
