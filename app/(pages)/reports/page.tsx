import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadReports } from '@/components/features/rules-reports/load-reports';
import { ReportForm } from '@/components/features/rules-reports/report-form';
import { RuleWrongList } from '@/components/features/rules-reports/rule-wrong-list';
import { Panel } from '@/components/features/shared/panel';
import { readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Báo cáo' };

export default async function ReportsPage() {
  const loaded = await loadReports();
  const header = <PageHeader title="Báo cáo" description="Tải Excel theo bộ lọc và xem các dòng bị báo “quy tắc sai”." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { collections, seasons, ruleWrong } = loaded.data;
  return (
    <>
      {header}
      <RuleProblemNotice status={readRuleStatus()} />
      <Panel title="Tải Excel" hint="một sheet cho mỗi nhóm check, kèm sheet tổng" id="report-export">
        <ReportForm collections={collections} seasons={seasons} />
      </Panel>
      <RuleWrongList items={ruleWrong} />
    </>
  );
}
