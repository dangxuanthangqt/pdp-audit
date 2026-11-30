// The Odoo data contract: the checks depend on `OdooSource`, so the xlsx file can later be replaced by an API
// (Python `audit/fetch/odoo.py`, `OdooSource` protocol).

import path from 'node:path';

export type { OdooSnapshot, OdooSource } from '@/lib/domain/odoo-product';

/** A mapped column is missing from the export: stop and ask Vi. */
export class OdooColumnError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OdooColumnError';
  }
}

export class OdooFileMissing extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OdooFileMissing';
  }
}

/**
 * The file exists but is not a readable xlsx workbook. The message is generic and safe for `odoo_imports.errors` and
 * the UI: only the file name (no directory), never the reader library's text, which may quote paths or file content.
 * The library error stays available as `cause` for the worker log.
 */
export class OdooFileUnreadable extends Error {
  constructor(file: string, cause: unknown) {
    super(`Could not read the Odoo export ${path.basename(file)}: the file is not a readable .xlsx workbook.`, { cause });
    this.name = 'OdooFileUnreadable';
  }
}
