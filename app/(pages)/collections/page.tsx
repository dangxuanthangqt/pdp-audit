import { Suspense } from 'react';
import { CollectionsTable } from '@/components/features/collections/collections-table';
import { CollectionsToolbar } from '@/components/features/collections/collections-toolbar';
import { filterCollections, parseCollectionFilters } from '@/components/features/collections/collections-filters';
import { OpenCollectionForm } from '@/components/features/dashboard/open-collection-form';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Collections' };

export default async function CollectionsPage({ searchParams }: { searchParams: Promise<SearchParamsInput> }) {
  const filters = parseCollectionFilters(await searchParams);
  const loaded = await loadDashboard({ showAll: filters.showAll });
  const header = <PageHeader title="Collections" description="Mọi collection trên site, quét tới đâu thấy số tới đó." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const d = loaded.data;
  const rows = filterCollections(d.collections, filters);
  const scanned = d.collections.filter((c) => c.scanned).length;
  return (
    <>
      {header}
      <OpenCollectionForm />
      {d.site_links_error ? <Banner variant="warning" title="Lần đọc trang chủ gần nhất bị lỗi"><span lang="en">{d.site_links_error}</span></Banner> : null}
      <p className="text-sm text-foreground-body">
        {!d.links_known
          ? 'Đang hiện mọi collection đã publish vì chưa đọc danh sách collection được link trên trang chủ lovepop.com. Bấm Làm mới catalog ở Dashboard để đọc.'
          : d.show_all
            ? `Đang hiện cả ${d.collections_total} collection đã publish, kể cả những cái không được link ở trang chủ.`
            : `Chỉ hiện ${d.collections_on_site} collection đang bán (được link từ trang chủ lovepop.com, đọc lúc ${formatTimestamp(d.site_links_refreshed_at)}). ${d.collections_total - d.collections_on_site} collection còn lại bị ẩn.`}{' '}
        Hiện {rows.length}, đã quét {scanned}.
      </p>
      <Suspense fallback={<Skeleton className="h-28" />}>
        <CollectionsToolbar />
      </Suspense>
      <CollectionsTable rows={rows} />
    </>
  );
}
