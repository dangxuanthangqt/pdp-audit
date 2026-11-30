// Read the first worksheet of an Odoo export as plain rows (openpyxl `data_only` values).

import ExcelJS from 'exceljs';
import type { CellValue } from 'exceljs';
import { OdooFileUnreadable } from './odoo-source';
import type { OdooCell } from './odoo-clean';

/** What openpyxl (data_only) gives for a cell: formulas as their cached result, rich text as plain text, errors as text. */
function plain(v: CellValue | undefined): OdooCell {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'object' || v instanceof Date) return v;
  if ('richText' in v) return v.richText.map((part) => part.text).join('');
  if ('result' in v) return plain(v.result as CellValue);
  if ('error' in v) return v.error;
  if ('text' in v) return typeof v.text === 'string' ? v.text : plain(v.text as CellValue);
  return null;
}

/**
 * Rows of the first worksheet as 0-based arrays; the first row is the header. The whole workbook is loaded (about
 * 1.5 s and 700 MB for the 26k-row export): exceljs' streaming reader needs `xl/workbook.xml` ahead of the sheet in
 * the zip and fails at random for files that store it after it (Odoo and exceljs writers do).
 */
export async function readFirstSheet(file: string): Promise<OdooCell[][]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.readFile(file);
  } catch (e) {
    throw new OdooFileUnreadable(file, e);
  }
  const rows: OdooCell[][] = [];
  workbook.worksheets[0]?.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values as (CellValue | undefined)[];
    rows.push(Array.from({ length: Math.max(values.length - 1, 0) }, (_, i) => plain(values[i + 1])));
  });
  return rows;
}
