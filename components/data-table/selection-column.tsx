import type { RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/ui/cn';
import { createDataTableColumnHelper, type DataTableColumn } from './data-table-features';

export const SELECT_COLUMN_ID = '__select';

/** Checkbox column: header toggles every row (not just the rendered window), cells toggle one row. */
export function createSelectionColumn<T extends RowData>(getRowLabel?: (row: T) => string): DataTableColumn<T> {
  const col = createDataTableColumnHelper<T>();
  return col.display({
    id: SELECT_COLUMN_ID,
    header: ({ table }) => (
      <Checkbox
        aria-label="Chọn tất cả dòng"
        checked={table.getIsAllRowsSelected()}
        indeterminate={table.getIsSomeRowsSelected()}
        onChange={table.getToggleAllRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Chọn ${getRowLabel ? getRowLabel(row.original) : `dòng ${row.index + 1}`}`}
        checked={row.getIsSelected()}
        onChange={row.getToggleSelectedHandler()}
      />
    ),
  }) as unknown as DataTableColumn<T>;
}

/** Stands in for the rows outside the rendered window so the scrollbar keeps the full height. */
export function SpacerRow({ height, colSpan }: { height: number; colSpan: number }) {
  return (
    <tr aria-hidden="true" style={{ height }}>
      <td colSpan={colSpan} className="p-0" />
    </tr>
  );
}

/**
 * Body row look. Rows touch both card edges, so hover and selected must differ from the mint page colour or the card
 * looks notched (data-table.md, I10). Sticky cells take `bg-inherit` so they follow the row's hover / selected / tint.
 */
export const ROW_CLASSES =
  'border-b border-border bg-surface hover:bg-item-hover data-[selected]:bg-secondary data-[selected]:hover:bg-secondary-hover';

/** Pinned columns: the checkbox column, and the first data column when `stickyFirstColumn` is set. */
export function stickyCellClass(index: number, enableSelection: boolean, stickyFirstColumn: boolean): string {
  if (enableSelection && index === 0) return 'sticky left-0 z-[1]';
  if (stickyFirstColumn && index === (enableSelection ? 1 : 0)) return cn('sticky z-[1]', enableSelection ? 'left-11' : 'left-0');
  return '';
}

/** No rows: the header stays (the user still sees which table), the body is one quiet line (empty-state.md). */
export function EmptyBodyRow({ colSpan, children }: { colSpan: number; children?: ReactNode }) {
  return (
    <tr aria-rowindex={2}>
      <td colSpan={colSpan} className="px-3">
        {children ?? <p className="py-6 text-center text-sm text-muted-foreground">Không có dữ liệu</p>}
      </td>
    </tr>
  );
}
