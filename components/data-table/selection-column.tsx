import type { RowData } from '@tanstack/react-table';
import { Checkbox } from '@/components/ui/checkbox';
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
