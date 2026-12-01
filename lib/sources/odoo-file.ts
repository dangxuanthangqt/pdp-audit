// Odoo products from Vi's product.template xlsx export (Python `XlsxOdooSource`, `newest_export`).

import fs from 'node:fs';
import path from 'node:path';
import { getDataDir } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import type { OdooSnapshot, OdooSource } from '@/lib/domain/odoo-product';
import type { PythonTypes } from '@/lib/py-compat/py-types';
import { loadOdooColumns } from '@/lib/rules/rule-sets';
import { pythonTypesOf } from './odoo-clean';
import { parseOdooRows } from './odoo-parse';
import { readFirstSheet } from './odoo-rows';
import { OdooColumnError, OdooFileMissing, OdooFileUnreadable } from './odoo-source';

export { OdooColumnError, OdooFileMissing, OdooFileUnreadable };

/** Folder the exports are put in (Python `config.ODOO_DIR`): `<data>/odoo`. */
export const odooDir = (): string => path.join(getDataDir(), 'odoo');

/** The newest `*.xlsx` by modification time; Excel lock files (`~$…`) are ignored. */
export function newestExport(directory: string = odooDir()): string {
  let names: string[] = [];
  try {
    names = fs
      .readdirSync(directory, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.xlsx$/i.test(e.name) && !e.name.startsWith('~$'))
      .map((e) => e.name);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  const files = names.map((n) => path.join(directory, n));
  if (!files.length) throw new OdooFileMissing(`No Odoo export (.xlsx) found in ${directory}`);
  return files.reduce((best, f) => (fs.statSync(f).mtimeMs > fs.statSync(best).mtimeMs ? f : best));
}

export interface XlsxOdooSourceOptions {
  /** Default: the newest export in `directory`. */
  path?: string;
  /** logical field -> export column; default the rule unit shared/odoo-columns (loadOdooColumns). */
  columns?: Record<string, string>;
  directory?: string;
}

/** Reads one export. One2many fields (bundle components) come as continuation rows with an empty id. */
export class XlsxOdooSource implements OdooSource {
  readonly path: string;
  readonly columns: Record<string, string>;

  constructor(opts: XlsxOdooSourceOptions = {}) {
    this.path = opts.path ?? newestExport(opts.directory);
    this.columns = opts.columns ?? loadOdooColumns();
  }

  /** [file name, file date as local naive ISO text] without loading: tells whether a reload is needed. */
  describe(): readonly [name: string, date: string] {
    return [path.basename(this.path), nowIso(new Date(fs.statSync(this.path).mtimeMs))];
  }

  /** Worker only: unpacks the whole workbook (~800 MB RSS, ~2 s for the real export); one file at a time. See readFirstSheet. */
  async load(): Promise<OdooSnapshot> {
    const [name, sourceDate] = this.describe();
    const { products, warnings } = parseOdooRows(await readFirstSheet(this.path), this.columns, name);
    const pythonTypes = new Map<string, PythonTypes>([...products].map(([sku, p]) => [sku, pythonTypesOf(p)]));
    return { products, source: name, sourceDate, warnings, pythonTypes };
  }
}

/** The source the worker uses: the newest export in the upload folder. */
export const OdooFileSource = XlsxOdooSource;
