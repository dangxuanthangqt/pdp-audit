import type { RowData } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import type { ChangeEventHandler, ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/ui/cn';
import { createDataTableColumnHelper, type DataTableColumn } from './data-table-features';

export const SELECT_COLUMN_ID = '__select';

interface SelectBoxProps {
  checked: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
}

function SelectAllBox({ indeterminate, ...props }: SelectBoxProps & { indeterminate: boolean }) {
  const t = useTranslations('common.table');
  return <Checkbox aria-label={t('selectAll')} indeterminate={indeterminate} {...props} />;
}

/** `label` names the row ("Chọn <label>"); without it the row is named by its 1-based position. */
function SelectRowBox({ label, position, ...props }: SelectBoxProps & { label: string | undefined; position: number }) {
  const t = useTranslations('common.table');
  const name = label !== undefined ? t('selectRow', { label }) : t('selectRowNumber', { shown: String(position) });
  return <Checkbox aria-label={name} {...props} />;
}

/** Checkbox column: header toggles every row (not just the rendered window), cells toggle one row. */
export function createSelectionColumn<T extends RowData>(getRowLabel?: (row: T) => string): DataTableColumn<T> {
  const col = createDataTableColumnHelper<T>();
  return col.display({
    id: SELECT_COLUMN_ID,
    header: ({ table }) => (
      <SelectAllBox
        checked={table.getIsAllRowsSelected()}
        indeterminate={table.getIsSomeRowsSelected()}
        onChange={table.getToggleAllRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <SelectRowBox
        label={getRowLabel?.(row.original)}
        position={row.index + 1}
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

/**
 * Pinned columns: the checkbox column, and the first data column when `stickyFirstColumn` is set. Only from `md`: on a
 * phone a pinned name column took most of the frame and left no room to scroll the rest into view (V6, 375 px).
 * Every class is `md:`-prefixed, including `left-*`: header cells are `sticky top-0` at every width, so a bare `left-0`
 * would still pin them sideways under `md`.
 */
export function stickyCellClass(index: number, enableSelection: boolean, stickyFirstColumn: boolean): string {
  if (enableSelection && index === 0) return 'md:sticky md:left-0 md:z-[1]';
  if (stickyFirstColumn && index === (enableSelection ? 1 : 0)) return cn('md:sticky md:z-[1]', enableSelection ? 'md:left-11' : 'md:left-0');
  return '';
}

/** No rows: the header stays (the user still sees which table), the body is one quiet line (empty-state.md). */
export function EmptyBodyRow({ colSpan, children }: { colSpan: number; children?: ReactNode }) {
  const t = useTranslations('common.table');
  return (
    <tr aria-rowindex={2}>
      <td colSpan={colSpan} className="px-3">
        {children ?? <p className="py-6 text-center text-sm text-muted-foreground">{t('empty')}</p>}
      </td>
    </tr>
  );
}

/**
 * A full-width row (renderFullRow) spans every column, so nothing of it would stay pinned on a sideways scroll while the
 * header and the other rows keep their pinned columns. From md its content sticks next to the checkbox column and is
 * exactly as wide as the visible frame (cqw of the `@container` scroller, minus the checkbox column and the cell padding).
 */
export function fullRowPinClass(enableSelection: boolean, stickyFirstColumn: boolean): string | undefined {
  if (enableSelection) return 'md:sticky md:left-14 md:w-[calc(100cqw-4.25rem)]';
  if (stickyFirstColumn) return 'md:sticky md:left-3 md:w-[calc(100cqw-1.5rem)]';
  return undefined;
}
