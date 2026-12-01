import { Library } from 'lucide-react';
import Link from 'next/link';
import { DataAgeBar } from '@/components/features/dashboard/data-age-bar';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { MissingReferencesPanel } from '@/components/features/dashboard/missing-references-panel';
import { OpenCollectionForm } from '@/components/features/dashboard/open-collection-form';
import { ReopenedPanel } from '@/components/features/dashboard/reopened-panel';
import { SummaryTiles } from '@/components/features/dashboard/summary-tiles';
import { SeasonPanel } from '@/components/features/season/season-panel';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { jobDisabledReason, readRuleStatus, ruleStatusFromData, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { baseUrl } from '@/lib/fetch/fetch-config';
import { PageHeader } from '@/components/shell/page-header';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const loaded = await loadDashboard({ showAll: false });
  const rules = readRuleStatus();
  const header = <PageHeader title="Dashboard" description="Tổng quan kết quả kiểm tra PDP và việc nên làm trước." />;
  if (loaded.state !== 'ok') {
    return <>{header}<RuleProblemNotice status={rules} /><LoadProblem problem={loaded} /></>;
  }

  const d = loaded.data;
  const dataRules = ruleStatusFromData(d.status.rules);
  const reason = jobDisabledReason(dataRules);
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Tổng quan kết quả kiểm tra PDP và việc nên làm trước."
        actions={
          <ExcelDownloadLink href="/api/export" label="Xuất Excel mọi collection đã quét" />
        }
      />
      <RuleProblemNotice status={dataRules} />
      <DataAgeBar status={d.status} linksRefreshedAt={d.site_links_refreshed_at} holidaysFetchedAt={d.seasons.fetched_at} now={new Date()} jobDisabledReason={reason} />
      <SeasonPanel panel={d.seasons} jobDisabledReason={reason} />
      <SummaryTiles tiles={d.tiles} />
      <p className="text-sm text-foreground-muted">Số liệu tính trên các sản phẩm đã quét và chưa Done.</p>
      <ReopenedPanel items={d.reopened} />
      <MissingReferencesPanel groups={d.missing_refs} storefrontUrl={baseUrl()} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <OpenCollectionForm />
        <Link href="/collections" className={cn(buttonVariants({ variant: 'secondary' }))}>
          <Library aria-hidden="true" />
          Xem {d.collections_on_site} collection đang bán
        </Link>
      </div>
    </>
  );
}
