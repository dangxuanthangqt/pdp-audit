import { useTranslations } from 'next-intl';
import { Suspense, type ReactNode } from 'react';
import { RuleLinksProvider } from '@/components/features/rules-edit/rule-links/rule-links-context';
import { richBold } from '@/components/ui/rich-bold';
import { Skeleton } from '@/components/ui/skeleton';
import type { RuleLinkMap } from '@/lib/rules/locate/rule-links-for-rows';
import type { CollectionView, Filters, SeasonView } from '@/lib/views/types';
import { formatInteger } from '@/i18n/format-integer';
import { filtersToQuery } from './listing-filters';
import { ListingFilterBar } from './listing-filter-bar';
import { ListingPager } from './listing-pager';
import { encodeListing } from '@/lib/ui/listing-wire';
import { WireListingTable } from './wire-listing-table';

interface ProductListingProps {
  view: CollectionView | SeasonView;
  filters: Filters;
  /** Extra page action in the tool row above the table, right side (collection page: "Done mọi sản phẩm PASS"). */
  toolbarEnd?: ReactNode;
  /** Where to edit the rule behind each FAIL / MANUAL / NO_REFERENCE row. The collection page gives its map; the season page passes `null` on purpose (no chip there). Required, so a caller cannot forget it. */
  ruleLinks: RuleLinkMap | null;
}

/** Filters, then one tool row (count left; collapse toggle and page actions right), the product table and the pager at its end, shared by the collection and season pages. The products go to the browser in the compact listing payload. */
export function ProductListing({ view, filters, toolbarEnd, ruleLinks }: ProductListingProps) {
  const t = useTranslations('listing');
  const tPartB = useTranslations('season.partB');
  const tDone = useTranslations('listing.done');
  const seasonPage = view.kind === 'season';
  const counts = { n: view.total, shown: formatInteger(view.shown_count), total: formatInteger(view.total), page: formatInteger(view.page), pages: formatInteger(view.pages) };
  // Part B with nothing in it and no filter set: say it is really empty (the filter message would be untrue).
  const emptyWhenUnfiltered = seasonPage && !filtersToQuery(filters, { page: 1 }) ? { title: tPartB('emptyTitle'), description: tPartB('emptyDescription') } : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Suspense fallback={<Skeleton className="h-24" />}>
        <ListingFilterBar configs={view.configs} seasonPage={seasonPage} hasListingSplit={view.grid_only > 0 || view.shopify_only > 0} />
      </Suspense>
      <RuleLinksProvider value={ruleLinks}>
        <WireListingTable
          listing={encodeListing(view.products)}
          showDone={filters.show_done}
          label={t(seasonPage ? 'label.season' : 'label.collection', { title: view.title })}
          toolbarStart={
            <div className="flex min-w-0 flex-col gap-1">
              <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
                {t(view.pages > 1 ? 'shownCountPaged' : 'shownCount', counts)}
              </p>
              <p className="max-w-[72ch] text-sm text-pretty text-muted-foreground">{tDone.rich('explain', { b: richBold })}</p>
            </div>
          }
          toolbarEnd={toolbarEnd}
          emptyWhenUnfiltered={emptyWhenUnfiltered}
        />
      </RuleLinksProvider>
      <ListingPager basePath={view.base_url} query={filtersToQuery(filters, { page: 1 })} page={view.page} pages={view.pages} />
    </div>
  );
}
