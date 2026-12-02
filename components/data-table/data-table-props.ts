import type { RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import type { DataTableColumn, RowSelectionState } from './data-table-features';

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
  /** Column ids whose cells are right-aligned (counts, amounts): their header text is right-aligned to match. */
  alignEndColumns?: readonly string[];
  /**
   * Content for a row that spans every column after the selection checkbox (a group header, a "7 rows folded" line).
   * Return `undefined` for ordinary rows. The row is still selectable and measured like any other.
   */
  renderFullRow?: (row: T) => ReactNode | undefined;
  /** Extra classes for a body row (tint a group header, mark a done row). Pinned cells inherit the row background, so a tint on a row with pinned cells must be opaque. */
  getRowClassName?: (row: T) => string | undefined;
  emptyState?: ReactNode;
  className?: string;
}
