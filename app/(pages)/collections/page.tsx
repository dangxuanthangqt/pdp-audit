import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CollectionsTable } from '@/components/features/collections/collections-table';
import { CollectionsToolbar } from '@/components/features/collections/collections-toolbar';
import { filterCollections, parseCollectionFilters } from '@/components/features/collections/collections-filters';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { SharedSettingsLink } from '@/components/features/rules-edit/shared-settings-link';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInteger } from '@/i18n/format-integer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('collections');
  return { title: t('title') };
}

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<SearchParamsInput> }) {
  const filters = parseCollectionFilters(await searchParams);
  const loaded = await loadDashboard({ showAll: filters.showAll });
  const t = await getTranslations('collections');
  const header = <PageHeader title={t('title')} description={t('description')} actions={<SharedSettingsLink unit="collection-children" />} />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const d = loaded.data;
  const rows = filterCollections(d.collections, filters);
  const scanned = d.collections.filter((c) => c.scanned).length;
  return (
    <>
      {header}
      {d.site_links_error ? <Banner variant="warning" title={t('siteLinksError')}><span lang="en">{d.site_links_error}</span></Banner> : null}
      <p className="max-w-[90ch] text-sm text-pretty text-muted-foreground">
        {!d.links_known
          ? t('scope.unknown')
          : d.show_all
            ? t('scope.all', { n: d.collections_total, shown: formatInteger(d.collections_total) })
            : t('scope.onSite', {
                onSiteN: d.collections_on_site,
                onSite: formatInteger(d.collections_on_site),
                hiddenN: d.collections_total - d.collections_on_site,
                at: formatTimestamp(d.site_links_refreshed_at),
                hidden: formatInteger(d.collections_total - d.collections_on_site),
              })}{' '}
        {t('scope.counts', { rows: formatInteger(rows.length), scanned: formatInteger(scanned) })}
      </p>
      <Suspense fallback={<Skeleton className="h-28" />}>
        <CollectionsToolbar />
      </Suspense>
      {/* "Show all" only widens the list, so it is not a filter here: zero collections without a search means nothing read yet. */}
      <CollectionsTable rows={rows} now={new Date().getTime()} firstUse={d.collections.length === 0 && !filters.q && !filters.scannedOnly} />
    </>
  );
}
