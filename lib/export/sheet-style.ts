// Sheet layout of the Excel export, as Python `export.py` builds it with openpyxl: bold header on a grey fill, fixed
// column widths, first row frozen (openpyxl freeze_panes "A2"), auto-filter over the used range, and the "Auto
// status" cell filled with the status colour. Facts: tests/fixtures/golden/excel-shape.json.

import type ExcelJS from 'exceljs';
import { FAIL, MANUAL, NO_REFERENCE, PASS, PENDING, SKIPPED } from '@/lib/checks/model';

export const FILLS: Readonly<Record<string, string>> = {
  [PASS]: 'D9F2DD', [FAIL]: 'F8D0D0', [MANUAL]: 'FBE7C2', [NO_REFERENCE]: 'E6DAF5', [SKIPPED]: 'E5E7EB', [PENDING]: 'DCE3EA',
};
export const HEADER_FILL = 'EEF0F3';
export const COLUMNS = ['Collection', 'SKU', 'Title', 'PDP URL', 'Configuration', 'License', 'Check item', 'On site', 'Rule',
  'Auto status', 'Reason', 'Review status', 'Note', 'Checked at', 'Listing'] as const;
export const WIDTHS = [26, 11, 50, 40, 26, 18, 22, 22, 40, 13, 60, 13, 30, 19, 40] as const;
export const SUMMARY_COLUMNS = ['Collection', 'Title', 'Products', 'Done', 'With FAIL', 'With MANUAL', 'With NO_REFERENCE',
  'Image PENDING', 'Last scanned', 'Exported rows'] as const;
export const SUMMARY_WIDTHS = [30, 40, 10, 8, 10, 12, 18, 14, 19, 14] as const;
/** 1-based column of "Auto status". */
export const STATUS_COLUMN = 10;

const solid = (rgb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${rgb}` } });

/** `_sheet(wb, title, header, widths)`. */
export function addSheet(wb: ExcelJS.Workbook, title: string, header: readonly string[], widths: readonly number[]): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(title, { views: [{ state: 'frozen', xSplit: 0, ySplit: 1, topLeftCell: 'A2' }] });
  ws.addRow([...header]);
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getRow(1).eachCell((c) => {
    c.font = { bold: true };
    c.fill = solid(HEADER_FILL);
  });
  return ws;
}

/** openpyxl drops "" cells (they read back as None): write them as empty cells. */
export const cellValue = (v: string | number | null | undefined): string | number | null => (v === '' || v === undefined ? null : v);

/** Append a data row; `status` colours the Auto status cell (white for an unknown status, like Python). */
export function addDataRow(ws: ExcelJS.Worksheet, values: (string | number | null)[], status?: string): void {
  const row = ws.addRow(values.map(cellValue));
  if (status !== undefined) row.getCell(STATUS_COLUMN).fill = solid(FILLS[status] ?? 'FFFFFF');
}

const columnLetter = (n: number): string => {
  let s = '';
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
};

/** `_finish(ws)`: auto-filter over `ws.dimensions` (A1 to the last used column / row). */
export function finishSheet(ws: ExcelJS.Worksheet, columns: number): void {
  ws.autoFilter = `A1:${columnLetter(columns)}${Math.max(1, ws.rowCount)}`;
}
