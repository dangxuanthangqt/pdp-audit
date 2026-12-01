'use client';

import { createDataTableColumnHelper, type DataTableColumn } from '@/components/data-table/data-table';
import { CheckItemCell, CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell } from './check-row-cells';
import type { ListingRow } from './listing-rows';

const col = createDataTableColumnHelper<ListingRow>();

/** Check rows only: product header rows and the folded-PASS line are full-width rows (`renderFullRow` in listing-table.tsx). */
const onlyCheck = (render: (r: Extract<ListingRow, { kind: 'check' }>) => React.ReactNode) => ({ row: { original } }: { row: { original: ListingRow } }) =>
  original.kind === 'check' ? render(original) : null;

/** Sorting is off everywhere: the order is the order of the live collection page. */
export const LISTING_COLUMNS: readonly DataTableColumn<ListingRow>[] = col.columns([
  col.display({ id: 'item', header: 'Check', enableSorting: false, cell: onlyCheck((r) => <CheckItemCell row={r.row} />) }),
  col.display({ id: 'site', header: 'Trên site', enableSorting: false, cell: onlyCheck((r) => <CheckSiteCell row={r.row} />) }),
  col.display({ id: 'rule', header: 'Quy tắc', enableSorting: false, cell: onlyCheck((r) => <CheckRuleCell handle={r.product.handle} row={r.row} />) }),
  col.display({ id: 'result', header: 'Kết quả tự động', enableSorting: false, cell: onlyCheck((r) => <CheckResultCell product={r.product} row={r.row} />) }),
  col.display({ id: 'review', header: 'Review', enableSorting: false, cell: onlyCheck((r) => <CheckReviewCell product={r.product} row={r.row} />) }),
  col.display({ id: 'note', header: 'Ghi chú', enableSorting: false, cell: onlyCheck((r) => <CheckNoteCell product={r.product} row={r.row} />) }),
]) as unknown as readonly DataTableColumn<ListingRow>[];

/** With the 44 px checkbox column: 956 px, the table card at 1280 px wide with the sidebar open minus its 8 px always-visible scrollbar (DESIGN.md); narrower screens scroll sideways. */
export const LISTING_COLUMN_WIDTHS = { item: 140, site: 130, rule: 182, result: 182, review: 150, note: 128 } as const;
