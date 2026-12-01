import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CollectionActions, DoneAllPassAction } from '@/components/features/collection-detail/collection-actions';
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
  const tSection = await getTranslations('shell.sections');
  const t = await getTranslations('collectionDetail');
  const rules = readRuleStatus();
  const exportHref = `/api/export?collection=${encodeURIComponent(view.handle)}${filtersToQuery(filters, { page: 1 }) ? `&${filtersToQuery(filters, { page: 1 })}` : ''}`;
  return (
    <>
      <PageHeader
        title={view.title}
        crumbs={detailCrumbs({ label: tSection('collections'), href: '/collections' }, view.title, (key) => tSection(key))}
        actions={<CollectionActions handle={view.handle} scanned={view.scanned} exportHref={exportHref} jobDisabledReason={jobDisabledReason(rules)} />}
      />
      <RuleProblemNotice status={rules} />
      <CollectionSummary view={view}>
        <p>
          {t.rich('checkImagesHint', {
            handle: view.handle,
            code: (chunks) => <code className="rounded-md bg-surface-hover px-1.5 py-0.5 text-xs text-foreground">{chunks}</code>,
          })}
        </p>
      </CollectionSummary>
      <BubbleTable items={view.children} source={view.children_source} parentTitle={view.title} now={new Date()} />
      {view.scanned ? (
        <ProductListing view={view} filters={filters} toolbarEnd={<DoneAllPassAction handle={view.handle} allPassCount={view.all_pass_keys.length} />} />
      ) : (
        <div className="rounded-card bg-surface shadow-card">
          <EmptyState title={t('notScanned.title')} description={t('notScanned.description')} />
        </div>
      )}
    </>
  );
}
