'use client';

import { createDataTableColumnHelper, type DataTableColumn } from '@/components/data-table/data-table';
import { CheckItemCell, CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell, SummaryCell } from './check-row-cells';
import type { ListingRow } from './listing-rows';
import { ProductDoneCell, ProductDoneNoteCell, ProductMetaCell, ProductStatusCell, ProductTitleCell, ThumbsCell } from './product-header-cells';

const col = createDataTableColumnHelper<ListingRow>();

/**
 * Seven aligned columns. A product header row reuses them (DataTable has no full-width row): title | thumbnails | details |
 * worst result | Done | Done note; a check row is item | on site | rule | result | review | note.
 * Sorting is off everywhere: the order is the order of the live collection page.
 */
export const LISTING_COLUMNS: readonly DataTableColumn<ListingRow>[] = col.columns([
  col.display({
    id: 'item',
    header: 'Check',
    enableSorting: false,
    cell: ({ row: { original: r } }) =>
      r.kind === 'product' ? <ProductTitleCell product={r.product} /> : r.kind === 'check' ? <CheckItemCell row={r.row} /> : <SummaryCell product={r.product} count={r.count} expanded={r.expanded} />,
  }),
  col.display({
    id: 'site',
    header: 'Trên site',
    enableSorting: false,
    cell: ({ row: { original: r } }) => (r.kind === 'product' ? <ThumbsCell product={r.product} /> : r.kind === 'check' ? <CheckSiteCell row={r.row} /> : null),
  }),
  col.display({
    id: 'rule',
    header: 'Quy tắc',
    enableSorting: false,
    cell: ({ row: { original: r } }) => (r.kind === 'product' ? <ProductMetaCell product={r.product} /> : r.kind === 'check' ? <CheckRuleCell row={r.row} /> : null),
  }),
  col.display({
    id: 'result',
    header: 'Kết quả tự động',
    enableSorting: false,
    cell: ({ row: { original: r } }) => (r.kind === 'product' ? <ProductStatusCell product={r.product} /> : r.kind === 'check' ? <CheckResultCell product={r.product} row={r.row} /> : null),
  }),
  col.display({
    id: 'review',
    header: 'Review / Done',
    enableSorting: false,
    cell: ({ row: { original: r } }) => (r.kind === 'product' ? <ProductDoneCell product={r.product} /> : r.kind === 'check' ? <CheckReviewCell product={r.product} row={r.row} /> : null),
  }),
  col.display({
    id: 'note',
    header: 'Ghi chú',
    enableSorting: false,
    cell: ({ row: { original: r } }) => (r.kind === 'product' ? <ProductDoneNoteCell product={r.product} /> : r.kind === 'check' ? <CheckNoteCell product={r.product} row={r.row} /> : null),
  }),
]) as unknown as readonly DataTableColumn<ListingRow>[];

/** Sum with the 44 px checkbox column = 1104 px: fits the 1130 px of the page content at 1440 px wide, scrolls sideways below that. */
export const LISTING_COLUMN_WIDTHS = { item: 180, site: 150, rule: 190, result: 210, review: 180, note: 150 } as const;
