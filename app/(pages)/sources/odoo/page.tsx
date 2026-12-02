import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { filterOdooRows, odooConfigurations, parseOdooDataFilters } from '@/components/features/odoo-data/odoo-data-filters';
import { OdooDataTable } from '@/components/features/odoo-data/odoo-data-table';
import { OdooDataToolbar } from '@/components/features/odoo-data/odoo-data-toolbar';
import { OdooSourceLine } from '@/components/features/odoo-data/odoo-source-line';
import { loadOdooData } from '@/components/features/odoo-data/load-odoo-data';
import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInteger } from '@/i18n/format-integer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('sources.odooData');
  return { title: t('title'), description: t('description') };
}

export default async function OdooDataPage({ searchParams }: { searchParams: Promise<SearchParamsInput> }) {
  const filters = parseOdooDataFilters(await searchParams);
  const loaded = await loadOdooData();
  const t = await getTranslations('sources.odooData');
  const tSection = await getTranslations('shell.sections');
  const header = (
    <PageHeader
      title={t('title')}
      description={t('description')}
      crumbs={[{ label: tSection('dashboard'), href: '/' }, { label: tSection('sources'), href: '/sources' }, { label: t('title') }]}
    />
  );
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { source, rows: all } = loaded.data;
  if (!all.length) {
    return (
      <>
        {header}
        <EmptyState
          title={t('none.title')}
          description={t('none.description')}
          action={<Link href="/sources#odoo-upload" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('none.action')}</Link>}
        />
      </>
    );
  }
  const rows = filterOdooRows(all, filters);
  return (
    <>
      {header}
      {/* One compact block (file, counts, warnings): every line above the table is height the table does not get. */}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <OdooSourceLine source={source} />
        <p className="text-sm text-muted-foreground">{t('counts', { n: rows.length, shown: formatInteger(rows.length), total: formatInteger(all.length) })}</p>
        {source.warnings.length ? (
          <details className="text-sm">
            <summary className="w-fit cursor-pointer font-medium text-status-manual">
              {t('warnings', { n: source.warnings.length, shown: formatInteger(source.warnings.length) })}
            </summary>
            <ul lang="en" className="mt-1 list-disc pl-5 text-muted-foreground">
              {source.warnings.map((w) => <li key={w} className="wrap-anywhere">{w}</li>)}
            </ul>
          </details>
        ) : null}
      </div>
      <Suspense fallback={<Skeleton className="h-28" />}>
        <OdooDataToolbar configurations={odooConfigurations(all)} />
      </Suspense>
      <OdooDataTable rows={rows} />
    </>
  );
}
