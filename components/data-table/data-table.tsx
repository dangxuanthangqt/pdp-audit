'use client';

import { useTable, type RowData, type SortingState } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/ui/cn';
import {
  DEFAULT_ROW_HEIGHT,
  createDataTableColumnHelper,
  dataTableFeatures,
  pruneSelection,
  resolveUpdater,
  type DataTableColumn,
  type RowSelectionState,
} from './data-table-features';
import { SELECT_COLUMN_ID, SpacerRow, createSelectionColumn } from './selection-column';
import { SortHeader, ariaSort } from './sort-header';

export { createDataTableColumnHelper };
export type { DataTableColumn, RowSelectionState };

export interface DataTableProps<T extends RowData> {
  data: readonly T[];
  columns: readonly DataTableColumn<T>[];
  /** Stable id per row (selection and React keys depend on it). */
  getRowId: (row: T, index: number) => string;
  /** Accessible name of the table, also used for the scroll region. */
  label: string;
  enableSelection?: boolean;
  /** Controlled selection; omit to let the table keep it. */
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (next: RowSelectionState) => void;
  /** Accessible name suffix for a row checkbox: "Chọn <label>". Defaults to the row number. */
  getRowLabel?: (row: T) => string;
  /**
   * Minimum and first-guess height of a row in px. Rows are measured once rendered (`measureElement`), so a row with
   * wrapped text, an image or a note simply grows; the guess only positions rows that were never rendered. Give images
   * a fixed size or aspect ratio so a row does not change height when the image loads.
   */
  rowHeight?: number;
  overscan?: number;
  /** Keep the first data column visible while scrolling sideways. */
  stickyFirstColumn?: boolean;
  /** Column id -> CSS width; switches the table to fixed layout so cells do not jump while scrolling. */
  columnWidths?: Record<string, string | number>;
  /**
   * Content for a row that spans every column after the selection checkbox (a group header, a "7 rows folded" line).
   * Return `undefined` for ordinary rows. The row is still selectable and measured like any other.
   */
  renderFullRow?: (row: T) => ReactNode | undefined;
  /** Extra classes for a body row (tint a group header, mark a done row). */
  getRowClassName?: (row: T) => string | undefined;
  emptyState?: ReactNode;
  className?: string;
}

const SELECT_WIDTH = 44;

export function DataTable<T extends RowData>({
  data,
  columns,
  getRowId,
  label,
  enableSelection = false,
  rowSelection,
  onRowSelectionChange,
  getRowLabel,
  rowHeight = DEFAULT_ROW_HEIGHT,
  overscan = 8,
  stickyFirstColumn = false,
  columnWidths,
  renderFullRow,
  getRowClassName,
  emptyState,
  className,
}: DataTableProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [ownSelection, setOwnSelection] = useState<RowSelectionState>({});
  const rawSelection = rowSelection ?? ownSelection;

  // Selected ids whose row is no longer in `data` (filter, rescan) are dropped, so a bulk action never touches rows the
  // user cannot see. The pruned value is reported to the owner of the selection (controlled or not) in an effect.
  const selection = useMemo(() => pruneSelection(rawSelection, data, getRowId), [rawSelection, data, getRowId]);
  useEffect(() => {
    if (selection === rawSelection) return;
    if (rowSelection === undefined) setOwnSelection(selection);
    onRowSelectionChange?.(selection);
  }, [selection, rawSelection, rowSelection, onRowSelectionChange]);

  const columnDefs = useMemo(() => {
    if (!enableSelection) return columns;
    return [createSelectionColumn<T>(getRowLabel), ...columns];
  }, [columns, enableSelection, getRowLabel]);

  const table = useTable(
    {
      features: dataTableFeatures,
      columns: columnDefs as DataTableColumn<T>[],
      data: data as T[],
      getRowId,
      enableRowSelection: enableSelection,
      state: { sorting, rowSelection: selection },
      onSortingChange: (updater) => setSorting((prev) => resolveUpdater(updater, prev)),
      onRowSelectionChange: (updater) => {
        const next = resolveUpdater(updater, selection);
        if (rowSelection === undefined) setOwnSelection(next);
        onRowSelectionChange?.(next);
      },
    },
    (state) => state,
  );

  const rows = table.getRowModel().rows;
  // TanStack Virtual returns non-memoizable functions; the React Compiler skips this component, which is the intended outcome.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    // Measured sizes are cached per key: key by row id so they follow the row through a sort or filter instead of the position.
    getItemKey: (index) => rows[index]?.id ?? index,
    // Real height of a rendered row. 0 means "not laid out" (hidden, jsdom): keep the estimate instead of collapsing the row.
    measureElement: (el, entry) => Math.round(entry?.borderBoxSize?.[0]?.blockSize ?? el.getBoundingClientRect().height) || rowHeight,
    overscan,
    initialRect: { width: 1024, height: 640 },
  });

  if (data.length === 0) {
    return <div className={cn('rounded-card border border-border bg-card', className)}>{emptyState ?? <EmptyState title="Không có dữ liệu" />}</div>;
  }

  const items = virtualizer.getVirtualItems();
  const padTop = items[0]?.start ?? 0;
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1]!.end : 0;
  const colCount = table.getAllLeafColumns().length;

  const stickyFor = (index: number): string => {
    const firstData = enableSelection ? 1 : 0;
    if (enableSelection && index === 0) return 'sticky left-0 z-[1]';
    if (stickyFirstColumn && index === firstData) return cn('sticky z-[1]', enableSelection ? 'left-11' : 'left-0');
    return '';
  };
  const widthFor = (id: string): string | number | undefined => (id === SELECT_COLUMN_ID ? SELECT_WIDTH : columnWidths?.[id]);

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label={`${label} (cuộn để xem thêm)`}
      tabIndex={0}
      className={cn('relative max-h-[70dvh] overflow-auto rounded-card border border-border bg-card', className)}
    >
      <table aria-rowcount={rows.length + 1} className={cn('w-full border-collapse text-sm', columnWidths && 'table-fixed')}>
        <caption className="sr-only">{label}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} aria-rowindex={1}>
              {group.headers.map((header, i) => (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={header.column.getCanSort() ? ariaSort(header.column.getIsSorted()) : undefined}
                  style={{ width: widthFor(header.column.id) }}
                  className={cn('sticky top-0 z-[2] border-b border-border-strong bg-muted px-3 text-left font-heading text-xs text-foreground', stickyFor(i), stickyFor(i) && 'z-[3]')}
                >
                  {header.isPlaceholder ? null : (
                    <SortHeader canSort={header.column.getCanSort()} sorted={header.column.getIsSorted()} onToggle={header.column.getToggleSortingHandler()}>
                      <table.FlexRender header={header} />
                    </SortHeader>
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {padTop > 0 ? <SpacerRow height={padTop} colSpan={colCount} /> : null}
          {items.map((item) => {
            const row = rows[item.index]!;
            const selected = row.getIsSelected();
            const full = renderFullRow?.(row.original);
            const cells = row.getAllCells();
            return (
              <tr
                key={row.id}
                ref={virtualizer.measureElement}
                data-index={item.index}
                data-row=""
                data-selected={selected || undefined}
                aria-rowindex={item.index + 2}
                aria-selected={enableSelection ? selected : undefined}
                style={{ height: rowHeight }} // a <tr> height is a minimum: taller content grows the row
                className={cn('border-b border-border data-[selected]:bg-primary-tint/40 hover:bg-muted/60', getRowClassName?.(row.original))}
              >
                {full !== undefined ? (
                  <>
                    {enableSelection ? (
                      <td className="px-3 py-1 align-middle">
                        <table.FlexRender cell={cells[0]!} />
                      </td>
                    ) : null}
                    <td colSpan={colCount - (enableSelection ? 1 : 0)} className="px-3 py-1 align-middle wrap-anywhere">
                      {full}
                    </td>
                  </>
                ) : (
                  cells.map((cell, i) => (
                    <td key={cell.id} className={cn('px-3 py-1 align-middle wrap-anywhere', stickyFor(i) && 'bg-card', stickyFor(i))}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))
                )}
              </tr>
            );
          })}
          {padBottom > 0 ? <SpacerRow height={padBottom} colSpan={colCount} /> : null}
        </tbody>
      </table>
    </div>
  );
}
