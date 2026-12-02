import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { catalogTypes, filterCatalogRows, parseCatalogDataFilters } from '@/components/features/catalog-data/catalog-data-filters';
import { CatalogDataTable } from '@/components/features/catalog-data/catalog-data-table';
import { CatalogDataToolbar } from '@/components/features/catalog-data/catalog-data-toolbar';
import { loadCatalogData } from '@/components/features/catalog-data/load-catalog-data';
import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { formatTimestamp } from '@/components/features/shared/format';
import { PageHeader } from '@/components/shell/page-header';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInteger } from '@/i18n/format-integer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('sources.catalogData');
  return { title: t('title'), description: t('description') };
}

export default async function CatalogDataPage({ searchParams }: { searchParams: Promise<SearchParamsInput> }) {
  const filters = parseCatalogDataFilters(await searchParams);
  const loaded = await loadCatalogData();
  const t = await getTranslations('sources.catalogData');
  const tSection = await getTranslations('shell.sections');
  const header = (
    <PageHeader
      title={t('title')}
      description={t('description')}
      crumbs={[{ label: tSection('dashboard'), href: '/' }, { label: tSection('sources'), href: '/sources' }, { label: t('title') }]}
    />
  );
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { refreshed_at, rows: all } = loaded.data;
  if (!all.length) {
    return (
      <>
        {header}
        <EmptyState
          title={t('none.title')}
          description={t('none.description')}
          action={<Link href="/sources#job-actions" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('none.action')}</Link>}
        />
      </>
    );
  }
  const rows = filterCatalogRows(all, filters);
  return (
    <>
      {header}
      {/* One compact block above the table: every line here is height the table does not get. */}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <p>{t.rich('refreshedAt', { at: formatTimestamp(refreshed_at) || '–', num: (chunks) => <span className="num">{chunks}</span> })}</p>
        <p>{t('counts', { n: rows.length, shown: formatInteger(rows.length), total: formatInteger(all.length) })}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-28" />}>
        <CatalogDataToolbar types={catalogTypes(all)} />
      </Suspense>
      <CatalogDataTable rows={rows} />
    </>
  );
}
