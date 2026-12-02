import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { filtersToQuery, parseListingFilters, type SearchParamsInput } from '@/components/features/listing/listing-filters';
import { ProductListing } from '@/components/features/listing/product-listing';
import { loadSeason } from '@/components/features/season/load-season';
import { SeasonPartA } from '@/components/features/season/season-part-a';
import { SeasonPartBNotice } from '@/components/features/season/season-part-b-notice';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { formatTimestamp } from '@/components/features/shared/format';
import { EnglishTerm } from '@/components/features/shared/panel';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { PageHeader } from '@/components/shell/page-header';
import { formatInteger } from '@/i18n/format-integer';
import { detailCrumbs } from '@/lib/ui/nav-items';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParamsInput>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations('season.detail');
  return { title: t('title', { title: (await params).slug }) };
}

export default async function SeasonPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const filters = parseListingFilters(await searchParams);
  const loaded = await loadSeason(slug, filters);
  if (loaded.state !== 'ok') return <><PageHeader title={slug} /><LoadProblem problem={loaded} /></>;

  const view = loaded.data;
  const tSection = await getTranslations('shell.sections');
  const t = await getTranslations('season.detail');
  const title = t('title', { title: view.title });
  const s = view.season;
  const summary = {
    nCollections: s.collections.length,
    collections: formatInteger(s.collections.length),
    pdps: formatInteger(s.pdps),
    nPartB: s.part_b,
    partB: formatInteger(s.part_b),
    title: view.title,
  };
  const rules = readRuleStatus();
  const query = filtersToQuery(filters, { page: 1 });
  const exportHref = `/api/export?season=${encodeURIComponent(view.slug)}${query ? `&${query}` : ''}`;
  return (
    <>
      <PageHeader
        title={title}
        crumbs={detailCrumbs({ label: tSection('season'), href: '/season' }, title, (key) => tSection(key))}
        description={view.last_checked_at ? t('descriptionChecked', { ...summary, checkedAt: formatTimestamp(view.last_checked_at) }) : t('description', summary)}
        actions={
          <>
            <JobLauncher type="season" payload={{ occasion: view.season.occasion }} label={t('refresh')} icon="refresh" disabledReason={jobDisabledReason(rules)} />
            <ExcelDownloadLink href={exportHref} label={t('export')} />
          </>
        }
      />
      <RuleProblemNotice status={rules} />
      <p className="max-w-prose text-sm text-pretty text-muted-foreground">
        {t.rich('intro', {
          back: (chunks) => <Link href="/season" className="font-medium text-foreground underline underline-offset-4">{chunks}</Link>,
        })}
      </p>
      <SeasonPartA view={view} now={new Date()} />
      {/* Same heading as the Panel titles (panel.tsx): Part B's listing is its own card, so the heading sits above it. */}
      <h2 className="text-lg font-semibold text-heading">
        {t('partBTitle', { title: view.title })}
        <EnglishTerm>{`Not yet in any ${view.title} collection`}</EnglishTerm>
        <span className="ml-2 text-sm font-normal text-muted-foreground">{t('partBScope', { title: view.title })}</span>
      </h2>
      <SeasonPartBNotice view={view} />
      <ProductListing view={view} filters={filters} ruleLinks={null} />
    </>
  );
}
