// The real Odoo export the upload spec sends: E2E_REAL_ODOO_XLSX, else the newest file of <live data>/odoo/uploads. The
// original is only ever READ: the spec uploads a copy kept in the test's own output folder. Also counts the rows with a
// SKU, reading the sheet with exceljs by the header the app's own rules map to `sku`, so the count does not come from
// the loader it checks.

import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import type { APIRequestContext } from '@playwright/test';
import { exportedRules } from '../../e2e/support/rules-import-files';
import { liveDatabaseFile } from './live-data-safety-guard';

export const ODOO_XLSX_ENV = 'E2E_REAL_ODOO_XLSX';

/** The file to upload, or null. Newest by name: stored names start with their upload timestamp. */
export function realOdooExport(): string | null {
  const named = process.env[ODOO_XLSX_ENV]?.trim();
  if (named) return fs.existsSync(named) ? path.resolve(named) : null;
  const dir = path.join(path.dirname(liveDatabaseFile()), 'odoo', 'uploads');
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$')).sort();
  const last = files.at(-1);
  return last ? path.join(dir, last) : null;
}

/** The name the person gave the file: the app stored it as `<yyyymmdd>-<hhmmss>-<6 hex>-<name>`. Keeps the export date in it. */
export const originalNameOf = (stored: string): string => path.basename(stored).replace(/^\d{8}-\d{6}-[0-9a-f]{6}-/, '');

/** Rows of the first sheet with a non-empty SKU, by the header the app maps to `sku` (rules unit shared/odoo-columns). */
export async function skuRowsInExport(request: APIRequestContext, file: string): Promise<number> {
  const unit = (await exportedRules(request)).units.find((u) => u.unit === 'shared/odoo-columns');
  const columns = (unit?.value as { columns?: { field: string; header: string }[] } | undefined)?.columns ?? [];
  const header = columns.find((c) => c.field === 'sku')?.header;
  if (!header) throw new Error('the rules have no Odoo column mapped to sku');
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(file, { sharedStrings: 'cache', worksheets: 'emit' });
  for await (const sheet of reader) {
    let skuColumn = 0;
    let rows = 0;
    for await (const row of sheet) {
      const cells = row.values as unknown[];
      if (row.number === 1) {
        skuColumn = cells.findIndex((v) => String(v ?? '').trim() === header);
        if (skuColumn < 1) throw new Error(`the export has no "${header}" column`);
        continue;
      }
      if (String(cells[skuColumn] ?? '').trim() !== '') rows += 1;
    }
    return rows;
  }
  return 0;
}
