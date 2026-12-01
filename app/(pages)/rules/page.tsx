import Link from 'next/link';
import { Suspense } from 'react';
import { FilterBar } from '@/components/data-table/filter-bar';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { AUDIT_FILTER_LABEL, PRODUCT_TYPE_GROUP_LABEL, RULES_TAB_LABEL } from '@/components/features/rules-reports/labels/rule-label-text-vi';
import { loadRuleProductTypes } from '@/components/features/rules-reports/load-rule-standard';
import { ProductTypeTable } from '@/components/features/rules-reports/product-type-table';
import type { ProductTypeFilter } from '@/components/features/rules-reports/rule-standard-view-model';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { ProductTypeGroup } from '@/lib/rules/standard/schemas-product-type';
import type { FilterField } from '@/lib/ui/url-filters';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quy tắc' };

type SearchParams = Record<string, string | string[] | undefined>;

const FIELDS: FilterField[] = [
  { key: 'audit', label: 'Audit', type: 'select', options: Object.entries(AUDIT_FILTER_LABEL).map(([value, label]) => ({ value, label })) },
  { key: 'q', label: 'Tìm cấu hình', type: 'search' },
];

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
  if (loaded.state !== 'ok') return <RulesPageFrame current="productTypes"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, rows, groups, filter, shown } = loaded.data;
  const title = filter.group ? PRODUCT_TYPE_GROUP_LABEL[filter.group] : RULES_TAB_LABEL.productTypes;
  return (
    <RulesPageFrame current="productTypes">
      <RulesStateBanner state={state} />
      <GroupTabsScroller label="Lọc theo nhóm">
        <Link href={groupHref(filter, null)} aria-current={filter.group === null ? 'page' : undefined} className={rulesTabClass(filter.group === null)}>
          Tất cả <span className="num text-foreground/70">({rows.length})</span>
        </Link>
        {groups.filter((g) => g.count > 0).map((g) => (
          <Link key={g.group} href={groupHref(filter, g.group)} aria-current={filter.group === g.group ? 'page' : undefined} className={rulesTabClass(filter.group === g.group)}>
            {PRODUCT_TYPE_GROUP_LABEL[g.group]} <span className="num text-foreground/70">({g.count})</span>
          </Link>
        ))}
      </GroupTabsScroller>
      <Suspense fallback={<Skeleton className="h-16" />}>
        <FilterBar fields={FIELDS} />
      </Suspense>
      <Panel id="product-types" title={title} hint={`${shown.length} hồ sơ`}>
        {shown.length ? (
          <ScrollFadeRegion label={title}>
            <ProductTypeTable rows={shown} withGroup={filter.group === null} labelledBy="product-types-title" />
          </ScrollFadeRegion>
        ) : (
          <EmptyState title="Không có hồ sơ khớp bộ lọc" description="Bỏ bớt bộ lọc để xem thêm." />
        )}
      </Panel>
    </RulesPageFrame>
  );
}
