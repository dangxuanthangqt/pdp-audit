import {
  createColumnHelper,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type RowSelectionState,
  type Updater,
} from '@tanstack/react-table';

/** Sorting + row selection only: no pagination or client filtering (filters live in the URL, see FilterBar). */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, datetime: sortFn_datetime, basic: sortFn_basic },
});

export type DataTableFeatures = typeof dataTableFeatures;
// Column arrays are heterogeneous in their value type (one accessor per field), which TanStack types as `any`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataTableColumn<T extends RowData> = ColumnDef<DataTableFeatures, T, any>;

export function createDataTableColumnHelper<T extends RowData>() {
  return createColumnHelper<DataTableFeatures, T>();
}

export type { RowSelectionState };

/** TanStack passes either a value or an updater function; callers of DataTable get plain state. */
export function resolveUpdater<S>(updater: Updater<S>, previous: S): S {
  return typeof updater === 'function' ? (updater as (old: S) => S)(previous) : updater;
}

export const DEFAULT_ROW_HEIGHT = 48;

/**
 * `selection` without the ids that have no row in `data`. Returns the same object when nothing was dropped (so callers
 * can compare by identity and effects do not loop); unselected (`false`) entries are kept as they are.
 */
export function pruneSelection<T>(selection: RowSelectionState, data: readonly T[], getRowId: (row: T, index: number) => string): RowSelectionState {
  const keys = Object.keys(selection);
  if (keys.length === 0) return selection;
  const present = new Set(data.map(getRowId));
  if (keys.every((id) => present.has(id))) return selection;
  return Object.fromEntries(Object.entries(selection).filter(([id]) => present.has(id)));
}
