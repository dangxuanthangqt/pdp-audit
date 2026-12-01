import { Suspense } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { ListingPager } from '@/components/features/listing/listing-pager';
import { CHANGE_SOURCE_LABEL, RULES_TAB_LABEL } from '@/components/features/rules-reports/labels/rule-label-text-vi';
import { loadRuleHistory } from '@/components/features/rules-reports/load-rule-standard';
import { PythonSourceBlock } from '@/components/features/rules-reports/python-source-block';
import { RuleHistoryTable } from '@/components/features/rules-reports/rule-history-table';
import { RuleIssuesPanel } from '@/components/features/rules-reports/rule-issues-panel';
import { RulesPageFrame } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { UnknownOdooValuesBlock } from '@/components/features/rules-reports/unknown-odoo-values-block';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { FilterField } from '@/lib/ui/url-filters';

export const dynamic = 'force-dynamic';
export const metadata = { title: RULES_TAB_LABEL.history };

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * /rules/history: what needs attention first (current issues, new Odoo values), then who changed what and when (one
 * set opened with `?set=`), then the Python copies read only. Filters come from the URL and are checked by the loader.
 */
export default async function RulesHistoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const p = await searchParams;
  const loaded = await loadRuleHistory({ unit: p.unit, source: p.source, page: p.page, set: p.set });
  if (loaded.state !== 'ok') return <RulesPageFrame current="history"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const h = loaded.data;
  const fields: FilterField[] = [
    { key: 'unit', label: 'Đơn vị', type: 'select', searchable: true, options: h.units.map((u) => ({ value: u.unit, label: u.unit })) },
    { key: 'source', label: 'Nguồn', type: 'select', options: h.sources.map((s) => ({ value: s, label: CHANGE_SOURCE_LABEL[s] })) },
  ];
  const query = new URLSearchParams();
  if (h.filter.unit) query.set('unit', h.filter.unit);
  if (h.filter.source) query.set('source', h.filter.source);
  return (
    <RulesPageFrame current="history">
      <RulesStateBanner state={h.state} />
      {h.rejected.length ? (
        <Banner title="Đã bỏ bộ lọc không hợp lệ">
          <span lang="en" className="font-mono text-xs">{h.rejected.join(', ')}</span>
        </Banner>
      ) : null}
      <RuleIssuesPanel groups={h.issueGroups} />
      <UnknownOdooValuesBlock data={h.unknownOdooValues} />
      <Panel id="change-sets" title="Các lần thay đổi" hint={String(h.changeSets.total)}>
        <Suspense fallback={<Skeleton className="h-16" />}>
          <FilterBar fields={fields} />
        </Suspense>
        {h.changeSets.rows.length ? <RuleHistoryTable history={h} /> : <EmptyState title="Chưa có thay đổi nào" />}
        <ListingPager basePath="/rules/history" query={query.toString()} page={h.changeSets.page} pages={h.changeSets.pageCount} />
      </Panel>
      <PythonSourceBlock sources={h.pythonSources} />
    </RulesPageFrame>
  );
}
