import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { CollectionView, Filters, SeasonView } from '@/lib/views/types';
import { filtersToQuery } from './listing-filters';
import { ListingFilterBar } from './listing-filter-bar';
import { ListingPager } from './listing-pager';
import { encodeListing } from '@/lib/ui/listing-wire';
import { WireListingTable } from './wire-listing-table';

interface ProductListingProps {
  view: CollectionView | SeasonView;
  filters: Filters;
}

/** Filters + counts + the product table + pager, shared by the collection and season pages. The products go to the browser in the compact listing payload. */
export function ProductListing({ view, filters }: ProductListingProps) {
  const seasonPage = view.kind === 'season';
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Suspense fallback={<Skeleton className="h-24" />}>
        <ListingFilterBar configs={view.configs} seasonPage={seasonPage} hasListingSplit={view.grid_only > 0 || view.shopify_only > 0} />
      </Suspense>
      <p aria-live="polite" className="text-sm text-foreground-body">
        Đang hiện {view.shown_count} / {view.total} sản phẩm{view.pages > 1 ? ` · trang ${view.page} / ${view.pages}` : ''}
      </p>
      <WireListingTable listing={encodeListing(view.products)} showDone={filters.show_done} label={seasonPage ? `Sản phẩm của mùa ${view.title}` : `Sản phẩm của collection ${view.title}`} />
      <ListingPager basePath={view.base_url} query={filtersToQuery(filters, { page: 1 })} page={view.page} pages={view.pages} />
    </div>
  );
}
