import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CollectionActions, DoneAllPassAction } from '@/components/features/collection-detail/collection-actions';
import { BubbleTable } from '@/components/features/collection-detail/bubble-table';
import { CollectionMembers } from '@/components/features/collection-detail/collection-members';
import { loadCollectionMembers } from '@/components/features/collection-detail/load-collection-members';
import { CollectionSummary } from '@/components/features/collection-detail/collection-summary';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { filtersToQuery, parseListingFilters, type SearchParamsInput } from '@/components/features/listing/listing-filters';
import { ProductListing } from '@/components/features/listing/product-listing';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';
import { getDbHandle } from '@/lib/db/client';
import { findActiveJobId } from '@/lib/db/jobs-repo';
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

/** The scan or check of this collection that is still running or queued, if any. A database error just means no panel. */
function activeJobFor(handle: string): number | undefined {
  try {
    return findActiveJobId(getDbHandle().db, handle) ?? undefined;
  } catch (err) {
    console.error('[collection page] could not look up the active job:', err);
    return undefined;
  }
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
  const activeJobId = activeJobFor(view.handle);
  const now = new Date();
  // Never scanned: show the product list when it was read (or the button that reads it) instead of just "not scanned".
  const members = view.scanned ? null : await loadCollectionMembers(view.handle);
  const exportHref = `/api/export?collection=${encodeURIComponent(view.handle)}${filtersToQuery(filters, { page: 1 }) ? `&${filtersToQuery(filters, { page: 1 })}` : ''}`;
  return (
    <>
      <PageHeader
        title={view.title}
        crumbs={detailCrumbs({ label: tSection('collections'), href: '/collections' }, view.title, (key) => tSection(key))}
        actions={<CollectionActions handle={view.handle} scanned={view.scanned} exportHref={exportHref} jobDisabledReason={jobDisabledReason(rules)} attachJobId={activeJobId} />}
      />
      <RuleProblemNotice status={rules} />
      <CollectionSummary view={view} now={now}>
        <p>{t('actionsHint')}</p>
        <p>
          {t.rich('checkImagesHint', {
            link: (chunks) => (
              <Link href={`/image-check?collection=${encodeURIComponent(view.handle)}`} className="font-medium text-foreground underline underline-offset-4">{chunks}</Link>
            ),
          })}
        </p>
      </CollectionSummary>
      <BubbleTable items={view.children} source={view.children_source} parentTitle={view.title} now={now} />
      {view.scanned ? (
        <ProductListing view={view} filters={filters} ruleLinks={view.ruleLinks} toolbarEnd={<DoneAllPassAction handle={view.handle} allPassCount={view.all_pass_keys.length} />} />
      ) : members?.state === 'ok' ? (
        <CollectionMembers handle={view.handle} members={members.data} />
      ) : (
        <div className="rounded-card bg-surface shadow-card">
          <EmptyState title={t('notScanned.title')} description={t('notScanned.description')} />
        </div>
      )}
    </>
  );
}
