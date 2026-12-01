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
import { detailCrumbs } from '@/lib/ui/nav-items';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParamsInput>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Mùa ${(await params).slug}` };
}

export default async function SeasonPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const filters = parseListingFilters(await searchParams);
  const loaded = await loadSeason(slug, filters);
  if (loaded.state !== 'ok') return <><PageHeader title={slug} /><LoadProblem problem={loaded} /></>;

  const view = loaded.data;
  const tSection = await getTranslations('shell.sections');
  const rules = readRuleStatus();
  const query = filtersToQuery(filters, { page: 1 });
  const exportHref = `/api/export?season=${encodeURIComponent(view.slug)}${query ? `&${query}` : ''}`;
  return (
    <>
      <PageHeader
        title={`Mùa ${view.title}`}
        crumbs={detailCrumbs({ label: tSection('season'), href: '/season' }, `Mùa ${view.title}`, (key) => tSection(key))}
        description={`${view.season.collections.length} collection theo mùa (${view.season.pdps} PDP) · ${view.season.part_b} sản phẩm Odoo “${view.title}” chưa nằm trong collection nào${view.last_checked_at ? ` · check lần cuối ${formatTimestamp(view.last_checked_at)}` : ''}`}
        actions={
          <>
            <JobLauncher type="season" payload={{ occasion: view.season.occasion }} label="Làm mới danh sách và check" icon="refresh" disabledReason={jobDisabledReason(rules)} />
            <ExcelDownloadLink href={exportHref} label="Xuất Excel" />
          </>
        }
      />
      <RuleProblemNotice status={rules} />
      <p className="max-w-prose text-sm text-pretty text-muted-foreground">
        <Link href="/season" className="font-medium text-foreground underline underline-offset-4">‹ Tất cả các dịp</Link> · Làm mới danh sách và check đọc lại lưới sản phẩm live của mỗi collection theo mùa cũ hơn 24 giờ, rồi check các sản phẩm bên dưới từ catalog index.
        Trang PDP chỉ được mở khi nhãn Flash Sale có thể đổi kết quả giá. Mở từng collection để quét và check sản phẩm riêng của nó.
      </p>
      <SeasonPartA view={view} now={new Date()} />
      {/* Same heading as the Panel titles (panel.tsx): Part B's listing is its own card, so the heading sits above it. */}
      <h2 className="text-lg font-semibold text-heading">
        B. Chưa nằm trong collection {view.title} nào
        <EnglishTerm>{`Not yet in any ${view.title} collection`}</EnglishTerm>
        <span className="ml-2 text-sm font-normal text-muted-foreground">(dịp Odoo = {view.title}, đang bán trên site)</span>
      </h2>
      <SeasonPartBNotice view={view} />
      <ProductListing view={view} filters={filters} />
    </>
  );
}
