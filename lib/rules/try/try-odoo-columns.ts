// "Try" for shared/odoo-columns: can the header row of the newest export in the upload folder be read with the columns as edited.
// Only the header row is read (never the products), the file is always the newest one of `<data>/odoo` (the caller names no
// path), and the judgement is lib/sources `mapColumns`, the function the load uses. Nothing is written.

import fs from 'node:fs';
import path from 'node:path';
import { nowIso } from '@/lib/db/time';
import { REQUIRED_ODOO_FIELDS } from '@/lib/rules/standard/validate-shared-units';
import { newestExport } from '@/lib/sources/odoo-file';
import { mapColumns } from '@/lib/sources/odoo-parse';
import { OdooColumnError, OdooFileMissing, OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';
import { readXlsxHeaderRow } from './read-xlsx-header-row';

export interface OdooTryColumn {
  field: string;
  header: string;
}
export interface OdooTryResult {
  /** The export that was looked at; null when the upload folder has none. */
  file: { name: string; modifiedAt: string } | null;
  /** The export could be opened and its header row read (false with no file, or a file that is not a readable workbook). */
  readable: boolean;
  /** Fields the load cannot run without that have no column in the list. */
  missingRequired: string[];
  /** Columns whose header is not in the header row of the export. */
  notFoundHeaders: OdooTryColumn[];
  ok: boolean;
}

/** Whether the load's own column mapping finds this one column in the header row. */
function headerFound(header: Awaited<ReturnType<typeof readXlsxHeaderRow>>, column: OdooTryColumn, fileName: string): boolean {
  if (column.header === '') return false;
  try {
    mapColumns(header, { [column.field]: column.header }, fileName);
    return true;
  } catch (e) {
    if (e instanceof OdooColumnError) return false;
    throw e;
  }
}

export async function tryOdooColumns(columns: readonly OdooTryColumn[], opts: { directory?: string } = {}): Promise<OdooTryResult> {
  const fields = new Set(columns.map((c) => c.field));
  const missingRequired = REQUIRED_ODOO_FIELDS.filter((f) => !fields.has(f));
  const answer = (file: OdooTryResult['file'], readable: boolean, notFoundHeaders: OdooTryColumn[] = []): OdooTryResult =>
    ({ file, readable, missingRequired, notFoundHeaders, ok: readable && missingRequired.length === 0 && notFoundHeaders.length === 0 });
  let found: string;
  try {
    found = newestExport(opts.directory);
  } catch (e) {
    if (e instanceof OdooFileMissing) return answer(null, false);
    throw e;
  }
  const file = { name: path.basename(found), modifiedAt: nowIso(new Date(fs.statSync(found).mtimeMs)) };
  let header: Awaited<ReturnType<typeof readXlsxHeaderRow>>;
  try {
    header = await readXlsxHeaderRow(found);
  } catch (e) {
    if (e instanceof OdooFileUnreadable || e instanceof XlsxArchiveRejected) return answer(file, false);
    throw e;
  }
  return answer(file, true, columns.filter((c) => !headerFound(header, c, file.name)));
}
