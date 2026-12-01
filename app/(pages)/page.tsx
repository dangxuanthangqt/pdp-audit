import { getTranslations } from 'next-intl/server';
import { CatalogHealthPanel } from '@/components/features/dashboard/catalog-health-panel';
import { CollectionHeatmap } from '@/components/features/dashboard/collection-heatmap';
import { DataAgeBar } from '@/components/features/dashboard/data-age-bar';
import { JobStrip } from '@/components/features/dashboard/job-strip';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { MissingReferencesPanel } from '@/components/features/dashboard/missing-references-panel';
import { ReopenedPanel } from '@/components/features/dashboard/reopened-panel';
import { ReviewTiles } from '@/components/features/dashboard/review-tiles';
import { TodoQueue } from '@/components/features/dashboard/todo-queue';
import { UnknownOdooValuesBanner } from '@/components/features/dashboard/unknown-odoo-values-banner';
import { SeasonPanel } from '@/components/features/season/season-panel';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { jobDisabledReason, readRuleStatus, ruleStatusFromData, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { baseUrl } from '@/lib/fetch/fetch-config';
import { PageHeader } from '@/components/shell/page-header';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

export const dynamic = 'force-dynamic';

// Layout and motion: DESIGN.md "Mint sương" + direction B, approved mock visuals/mint-dashboard-suggestion.html. Block entry,
// count-up, bars and heat cells are dashboard-only (`.dash-*` in app/globals.css) and switch off under reduced motion.
export default async function DashboardPage() {
  const loaded = await loadDashboard({ showAll: false });
  const rules = readRuleStatus();
  const t = await getTranslations('dashboard');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') {
    return (
      <>
        {header}
        <RuleProblemNotice status={rules} />
        <LoadProblem problem={loaded} />
      </>
    );
  }

  const d = loaded.data;
  const dataRules = ruleStatusFromData(d.status.rules);
  const reason = jobDisabledReason(dataRules);
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={<ExcelDownloadLink href="/api/export" label={t('exportAll')} />}
      />
      <RuleProblemNotice status={dataRules} />
      <DataAgeBar
        status={d.status}
        linksRefreshedAt={d.site_links_refreshed_at}
        holidaysFetchedAt={d.seasons.fetched_at}
        now={new Date()}
        jobDisabledReason={reason}
      />
      <UnknownOdooValuesBanner />
      <JobStrip />
      {/* One region for every summary number: E2E and axe find the tiles by this name. */}
      <section aria-label={t('statsRegion')} className="dash-stats flex flex-col gap-5">
        <div className="dash-row grid gap-5">
          <CatalogHealthPanel audited={d.tiles.audited} health={d.health} />
          <ReviewTiles reviews={d.reviews} tiles={d.tiles} />
        </div>
        <div className="dash-row grid gap-5">
          <CollectionHeatmap collections={d.collections} onSite={d.collections_on_site} />
          <TodoQueue tiles={d.tiles} />
        </div>
      </section>
      <ReopenedPanel items={d.reopened} />
      <div className="dash-enter dash-i-7">
        <SeasonPanel panel={d.seasons} jobDisabledReason={reason} />
      </div>
      <MissingReferencesPanel groups={d.missing_refs} storefrontUrl={baseUrl()} />
    </>
  );
}
