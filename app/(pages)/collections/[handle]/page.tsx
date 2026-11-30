import type { Metadata } from 'next';
import { CollectionActions } from '@/components/features/collection-detail/collection-actions';
import { BubbleTable } from '@/components/features/collection-detail/bubble-table';
import { CollectionSummary } from '@/components/features/collection-detail/collection-summary';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { filtersToQuery, parseListingFilters, type SearchParamsInput } from '@/components/features/listing/listing-filters';
import { ProductListing } from '@/components/features/listing/product-listing';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { detailCrumbs } from '@/lib/ui/nav-items';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<SearchParamsInput>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).handle };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const filters = parseListingFilters(await searchParams);
  const loaded = await loadCollection(handle, filters);
  if (loaded.state !== 'ok') return <><PageHeader title={handle} /><LoadProblem problem={loaded} /></>;

  const view = loaded.data;
  const rules = readRuleStatus();
  const exportHref = `/api/export?collection=${encodeURIComponent(view.handle)}${filtersToQuery(filters, { page: 1 }) ? `&${filtersToQuery(filters, { page: 1 })}` : ''}`;
  return (
    <>
      <PageHeader
        title={view.title}
        crumbs={detailCrumbs({ label: 'Collections', href: '/collections' }, view.title)}
        actions={<CollectionActions handle={view.handle} scanned={view.scanned} allPassCount={view.all_pass_keys.length} exportHref={exportHref} jobDisabledReason={jobDisabledReason(rules)} />}
      />
      <RuleProblemNotice status={rules} />
      <CollectionSummary view={view} />
      <p className="text-sm text-foreground-body">
        Để chạy kiểm tra ảnh so với mô tả, gõ trong Claude Code: <code>/check-images {view.handle}</code>
      </p>
      <BubbleTable items={view.children} source={view.children_source} parentTitle={view.title} />
      {view.scanned ? (
        <ProductListing view={view} filters={filters} />
      ) : (
        <div className="rounded-card border border-border bg-card">
          <EmptyState title="Collection này chưa được quét" description="Bấm Quét collection ở trên (khoảng 1 giây mỗi sản phẩm)." />
        </div>
      )}
    </>
  );
}
