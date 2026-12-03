'use client';

import type { useTranslations } from 'next-intl';
import { createDataTableColumnHelper, type DataTableColumn } from '@/components/data-table/data-table';
import { CheckItemCell, CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell } from './check-row-cells';
import { StatusLegendHelp } from '@/components/status/status-legend-help';
import type { ListingRow } from './listing-rows';

const col = createDataTableColumnHelper<ListingRow>();
type Translate = ReturnType<typeof useTranslations<'listing.columns'>>;

/** Check rows only: product header rows and the folded-PASS line are full-width rows (`renderFullRow` in listing-table.tsx). */
const onlyCheck = (render: (r: Extract<ListingRow, { kind: 'check' }>) => React.ReactNode) => ({ row: { original } }: { row: { original: ListingRow } }) =>
  original.kind === 'check' ? render(original) : null;

/** The result column's title with the "?" that explains the labels in its cells. */
const ResultHeader = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1">
    {label}
    <StatusLegendHelp />
  </span>
);

/** Sorting is off everywhere: the order is the order of the live collection page. */
export const buildListingColumns = (t: Translate): readonly DataTableColumn<ListingRow>[] => col.columns([
  col.display({ id: 'item', header: t('item'), enableSorting: false, cell: onlyCheck((r) => <CheckItemCell row={r.row} />) }),
  col.display({ id: 'site', header: t('site'), enableSorting: false, cell: onlyCheck((r) => <CheckSiteCell row={r.row} />) }),
  col.display({ id: 'rule', header: t('rule'), enableSorting: false, cell: onlyCheck((r) => <CheckRuleCell handle={r.product.handle} configuration={r.product.configuration} row={r.row} />) }),
  col.display({ id: 'result', header: () => <ResultHeader label={t('result')} />, enableSorting: false, cell: onlyCheck((r) => <CheckResultCell product={r.product} row={r.row} />) }),
  col.display({ id: 'review', header: t('review'), enableSorting: false, cell: onlyCheck((r) => <CheckReviewCell product={r.product} row={r.row} />) }),
  col.display({ id: 'note', header: t('note'), enableSorting: false, cell: onlyCheck((r) => <CheckNoteCell product={r.product} row={r.row} />) }),
]) as unknown as readonly DataTableColumn<ListingRow>[];

/** With the 44 px checkbox column: 956 px, the table card at 1280 px wide with the sidebar open minus its 8 px always-visible scrollbar (DESIGN.md); narrower screens scroll sideways. */
export const LISTING_COLUMN_WIDTHS = { item: 140, site: 130, rule: 182, result: 182, review: 150, note: 128 } as const;
