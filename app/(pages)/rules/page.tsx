import type { Metadata } from 'next';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { RulesEntryActions } from '@/components/features/rules-edit/rules-entry-actions';
import { loadRuleProductTypes } from '@/components/features/rules-reports/load-rule-standard';
import { ProductTypeTable } from '@/components/features/rules-reports/product-type-table';
import type { ProductTypeFilter } from '@/components/features/rules-reports/rule-standard-view-model';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInteger } from '@/i18n/format-integer';
import type { ProductTypeGroup } from '@/lib/rules/standard/schemas-product-type';
import type { FilterField } from '@/lib/ui/url-filters';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rules');
  return { title: t('title') };
}

type SearchParams = Record<string, string | string[] | undefined>;

const AUDIT_FILTERS = ['audited', 'not-audited'] as const;
const num = (chunks: ReactNode) => <span className="num text-foreground/70">{chunks}</span>;

/** /rules with this group (null = every group), the audit and search filters kept. */
function groupHref(filter: ProductTypeFilter, group: ProductTypeGroup | null): string {
  const q = new URLSearchParams();
  if (group) q.set('group', group);
  if (filter.audit) q.set('audit', filter.audit);
  if (filter.q) q.set('q', filter.q);
  const text = q.toString();
  return text ? `/rules?${text}` : '/rules';
}

export default async function RulesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const p = await searchParams;
  const loaded = await loadRuleProductTypes({ group: p.group, audit: p.audit, q: p.q });
  if (loaded.state !== 'ok') return <RulesPageFrame current="productTypes" actions={<RulesEntryActions />}><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, rows, groups, filter, shown } = loaded.data;
  const t = await getTranslations('rules');
  const tEdit = await getTranslations('rulesProfileEdit');
  const groupLabel = (group: ProductTypeGroup) => t(`labels.productTypeGroup.${group}`);
  const title = filter.group ? groupLabel(filter.group) : t('tabs.productTypes');
  const fields: FilterField[] = [
    { key: 'audit', label: t('productTypes.audit'), type: 'select', options: AUDIT_FILTERS.map((value) => ({ value, label: t(`labels.auditFilter.${value}`) })) },
    { key: 'q', label: t('productTypes.search'), type: 'search' },
  ];
  return (
    <RulesPageFrame current="productTypes" actions={<RulesEntryActions />}>
      <RulesStateBanner state={state} />
      <GroupTabsScroller label={t('productTypes.groupTabs')}>
        <Link href={groupHref(filter, null)} aria-current={filter.group === null ? 'page' : undefined} className={rulesTabClass(filter.group === null)}>
          {t.rich('productTypes.all', { shown: formatInteger(rows.length), num })}
        </Link>
        {groups.filter((g) => g.count > 0).map((g) => (
          <Link key={g.group} href={groupHref(filter, g.group)} aria-current={filter.group === g.group ? 'page' : undefined} className={rulesTabClass(filter.group === g.group)}>
            {t.rich('tabCount', { label: groupLabel(g.group), shown: formatInteger(g.count), num })}
          </Link>
        ))}
      </GroupTabsScroller>
      <Suspense fallback={<Skeleton className="h-16" />}>
        <FilterBar fields={fields} />
      </Suspense>
      <Panel
        id="product-types" title={title} hint={t('productTypes.hint', { n: shown.length, shown: formatInteger(shown.length) })}
        actions={(
          <Link href="/rules/product-types/new" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <Plus aria-hidden="true" />
            {tEdit('entry.add')}
          </Link>
        )}
      >
        {shown.length ? (
          <ScrollFadeRegion label={title}>
            <ProductTypeTable rows={shown} withGroup={filter.group === null} labelledBy="product-types-title" />
          </ScrollFadeRegion>
        ) : (
          <EmptyState title={t('productTypes.emptyTitle')} description={t('productTypes.emptyDescription')} />
        )}
      </Panel>
    </RulesPageFrame>
  );
}
