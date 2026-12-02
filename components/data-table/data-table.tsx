'use client';

import { useTable, type RowData, type SortingState } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { EmptyBodyRow, ROW_CLASSES, SELECT_COLUMN_ID, SpacerRow, createSelectionColumn, stickyCellClass, fullRowPinClass } from './selection-column';
import type { DataTableProps } from './data-table-props';
import { SortHeader, ariaSort } from './sort-header';

export { createDataTableColumnHelper };
export type { DataTableColumn, DataTableProps, RowSelectionState };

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
  alignEndColumns,
  renderFullRow,
  getRowClassName,
  emptyState,
  className,
}: DataTableProps<T>) {
  const t = useTranslations('common.table');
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

  const items = virtualizer.getVirtualItems();
  const padTop = items[0]?.start ?? 0;
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1]!.end : 0;
  const colCount = table.getAllLeafColumns().length;
  const isEmpty = rows.length === 0;

  const stickyFor = (index: number): string => stickyCellClass(index, enableSelection, stickyFirstColumn);
  const fullRowPin = fullRowPinClass(enableSelection, stickyFirstColumn);
  // No rows: nothing to sort, so the headers are plain text (no button, no arrow, no aria-sort) until rows arrive.
  const canSort = (column: { getCanSort: () => boolean }): boolean => !isEmpty && column.getCanSort();
  // No rows: no fixed widths either, the header fits its card instead of scrolling sideways over one empty line.
  const fixedWidths = isEmpty ? undefined : columnWidths;
  const widthFor = (id: string): string | number | undefined => (id === SELECT_COLUMN_ID ? SELECT_WIDTH : fixedWidths?.[id]);

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label={t('scrollable', { label })}
      tabIndex={0}
      // evon:ui-ux card (Mint sương): white, no border, soft shadow. `relative` keeps sr-only labels inside the clip.
      className={cn('relative @container max-h-[70dvh] overflow-auto rounded-card bg-surface shadow-card', className)}
    >
      <table aria-rowcount={rows.length + 1} className={cn('w-full border-collapse text-sm', fixedWidths && 'table-fixed')}>
        <caption className="sr-only">{label}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} aria-rowindex={1}>
              {group.headers.map((header, i) => (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={canSort(header.column) ? ariaSort(header.column.getIsSorted()) : undefined}
                  style={{ width: widthFor(header.column.id) }}
                  className={cn(
                    'sticky top-0 z-[2] border-b border-border bg-surface px-3 text-left text-xs font-medium text-muted-foreground',
                    alignEndColumns?.includes(header.column.id) && 'text-right',
                    stickyFor(i),
                    stickyFor(i) && 'md:z-[3]',
                  )}
                >
                  {/* No rows: hide "select all" (it would select nothing) but keep the column so nothing shifts. */}
                  {header.isPlaceholder || (isEmpty && header.column.id === SELECT_COLUMN_ID) ? null : (
                    <SortHeader canSort={canSort(header.column)} sorted={header.column.getIsSorted()} onToggle={header.column.getToggleSortingHandler()}>
                      <table.FlexRender header={header} />
                    </SortHeader>
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {isEmpty ? <EmptyBodyRow colSpan={colCount}>{emptyState}</EmptyBodyRow> : null}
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
                className={cn(ROW_CLASSES, getRowClassName?.(row.original))}
              >
                {full !== undefined ? (
                  <>
                    {enableSelection ? (
                      <td className={cn('px-3 py-1 align-middle', stickyFor(0) && 'bg-inherit', stickyFor(0))}>
                        <table.FlexRender cell={cells[0]!} />
                      </td>
                    ) : null}
                    <td colSpan={colCount - (enableSelection ? 1 : 0)} className="px-3 py-1 align-middle wrap-anywhere">
                      <div className={fullRowPin}>{full}</div>
                    </td>
                  </>
                ) : (
                  cells.map((cell, i) => (
                    <td key={cell.id} className={cn('px-3 py-1 align-middle wrap-anywhere', stickyFor(i) && 'bg-inherit', stickyFor(i))}>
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
