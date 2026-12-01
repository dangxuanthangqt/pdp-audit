// WORKER ONLY (see readFirstSheet in odoo-rows.ts): validating unpacks the whole workbook, ~800 MB RSS and ~2 s of
// blocked event loop for the real 6 MB export. The upload route stores the file, runs `guardXlsxArchive` (cheap,
// central directory only) and enqueues a job; the worker calls validateOdooFile, then loads one file at a time.
//
// Check an uploaded Odoo export before it is accepted (the upload API stores the verdict in `odoo_imports`): the
// mapped columns exist, SKUs are present and unique, there is an export date and some Active + Online products.
// It runs the same row loop as the loader, so what is accepted here loads the same way later; the warnings are the
// loader's own (`Duplicate SKU …`, `Product without SKU skipped …`).

import { statSync } from 'node:fs';
import path from 'node:path';
import { nowIso } from '@/lib/db/time';
import { loadOdooColumns } from '@/lib/rules/rule-sets';
import { isActiveOnline } from './odoo-fields';
import { parseOdooRows } from './odoo-parse';
import { readFirstSheet } from './odoo-rows';
import { OdooColumnError, OdooFileUnreadable } from './odoo-source';
import { XlsxArchiveRejected } from './xlsx-archive-guard';

export interface OdooValidation {
  /** `valid` is loadable; `rejected` carries the reasons in `errors`. */
  status: 'valid' | 'rejected';
  /** `YYYY-MM-DD`: the date in the file name (`…_2026-11-11.xlsx`), else the file's modification date. */
  exportDate: string | null;
  /** Products by unique SKU. */
  rowCount: number;
  activeOnlineCount: number;
  warnings: string[];
  errors: string[];
}

export interface ValidateOdooOptions {
  /** The name the user uploaded; the stored name is usually a timestamped copy. */
  originalName?: string;
  /** logical field -> export column; default the rule unit shared/odoo-columns (loadOdooColumns). */
  columns?: Record<string, string>;
}

const DATE_IN_NAME = /(\d{4}-\d{2}-\d{2})/;

function exportDateOf(file: string, originalName?: string): string | null {
  const fromName = DATE_IN_NAME.exec(originalName ?? path.basename(file))?.[1];
  if (fromName) return fromName;
  try {
    return nowIso(new Date(statSync(file).mtimeMs)).slice(0, 10);
  } catch {
    return null;
  }
}

const rejected = (exportDate: string | null, errors: string[], warnings: string[] = []): OdooValidation => ({
  status: 'rejected', exportDate, rowCount: 0, activeOnlineCount: 0, warnings, errors,
});

/** Worker only: unpacks the whole workbook. Rejections (bad columns, not an xlsx, zip bomb) come back as a verdict, not a throw. */
export async function validateOdooFile(file: string, opts: ValidateOdooOptions = {}): Promise<OdooValidation> {
  const exportDate = exportDateOf(file, opts.originalName);
  const columns = opts.columns ?? loadOdooColumns();
  try {
    const { products, warnings } = parseOdooRows(await readFirstSheet(file), columns, opts.originalName ?? path.basename(file));
    const rowCount = products.size;
    const activeOnlineCount = [...products.values()].filter(isActiveOnline).length;
    const errors: string[] = [];
    if (rowCount === 0) errors.push('The export has no product with a SKU.');
    else if (activeOnlineCount === 0) errors.push('No product is Active on the Online Store: wrong export or wrong columns.');
    if (errors.length) return { ...rejected(exportDate, errors, warnings), rowCount, activeOnlineCount };
    return { status: 'valid', exportDate, rowCount, activeOnlineCount, warnings, errors };
  } catch (e) {
    if (e instanceof OdooColumnError || e instanceof OdooFileUnreadable || e instanceof XlsxArchiveRejected) return rejected(exportDate, [e.message]);
    throw e;
  }
}
