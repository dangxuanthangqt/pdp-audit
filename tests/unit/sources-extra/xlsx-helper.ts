// Build small Odoo-shaped exports for the loader tests (header = the mapped columns of config/odoo_columns.yaml).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach } from 'vitest';
import { loadOdooColumns } from '@/lib/rules/rule-sets';

export const COLUMNS = loadOdooColumns();
export type TestCell = ExcelJS.CellValue;

const dirs: string[] = [];
export function tempDirFactory(): () => string {
  afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  return () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-odoo-extra-'));
    dirs.push(d);
    return d;
  };
}

/** One row per object keyed by LOGICAL names (record_id, sku, ...); missing = empty cell. */
export async function writeExport(file: string, rows: Record<string, TestCell>[], opts: { drop?: string[]; header?: string[] } = {}) {
  const logical = Object.keys(COLUMNS).filter((k) => !opts.drop?.includes(k));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRow(opts.header ?? logical.map((k) => COLUMNS[k]));
  for (const r of rows) ws.addRow(logical.map((k) => r[k] ?? null));
  await wb.xlsx.writeFile(file);
}
