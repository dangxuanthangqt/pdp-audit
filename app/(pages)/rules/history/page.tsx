import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { ListingPager } from '@/components/features/listing/listing-pager';
import { loadRuleHistory } from '@/components/features/rules-reports/load-rule-standard';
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
import { formatInteger } from '@/i18n/format-integer';
import type { FilterField } from '@/lib/ui/url-filters';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rules');
  return { title: t('tabs.history') };
}

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * /rules/history: what needs attention first (current issues, new Odoo values), then who changed what and when (one
 * set opened with `?set=`). Filters come from the URL and are checked by the loader.
 */
export default async function RulesHistoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const p = await searchParams;
  const loaded = await loadRuleHistory({ unit: p.unit, source: p.source, actor: p.actor, page: p.page, set: p.set });
  if (loaded.state !== 'ok') return <RulesPageFrame current="history"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const h = loaded.data;
  const t = await getTranslations('rules');
  const fields: FilterField[] = [
    { key: 'unit', label: t('history.unit'), type: 'select', searchable: true, options: h.units.map((u) => ({ value: u.unit, label: u.unit })) },
    { key: 'source', label: t('history.source'), type: 'select', options: h.sources.map((s) => ({ value: s, label: t(`labels.changeSource.${s}`) })) },
    // A short list (the people who edited, plus the names the app writes under): a plain select, not a search box.
    { key: 'actor', label: t('history.actor'), type: 'select', options: h.actors.map((a) => ({ value: a, label: a })) },
  ];
  const query = new URLSearchParams();
  if (h.filter.unit) query.set('unit', h.filter.unit);
  if (h.filter.source) query.set('source', h.filter.source);
  if (h.filter.actor) query.set('actor', h.filter.actor);
  const filtered = Boolean(h.filter.unit || h.filter.source || h.filter.actor);
  return (
    <RulesPageFrame current="history">
      <RulesStateBanner state={h.state} />
      {h.rejected.length ? (
        <Banner title={t('history.rejected')}>
          <span lang="en" className="font-mono text-xs">{h.rejected.join(', ')}</span>
        </Banner>
      ) : null}
      <RuleIssuesPanel groups={h.issueGroups} />
      <UnknownOdooValuesBlock data={h.unknownOdooValues} profiles={h.profiles} />
      <Panel id="change-sets" title={t('history.changeSets')} hint={String(h.changeSets.total)}>
        <Suspense fallback={<Skeleton className="h-16" />}>
          <FilterBar fields={fields} />
        </Suspense>
        <p role="status" className="num text-sm text-muted-foreground">
          {filtered
            ? t('history.resultCount', { n: h.changeSets.total, shown: formatInteger(h.changeSets.total) })
            : h.changeSets.total ? t('history.resultTotal', { n: h.changeSets.total, shown: formatInteger(h.changeSets.total) }) : null}
        </p>
        {h.changeSets.rows.length ? <RuleHistoryTable history={h} /> : <EmptyState title={t('history.empty')} />}
        <ListingPager basePath="/rules/history" query={query.toString()} page={h.changeSets.page} pages={h.changeSets.pageCount} />
      </Panel>
    </RulesPageFrame>
  );
}
