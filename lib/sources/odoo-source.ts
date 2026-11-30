// The Odoo data contract: the checks depend on `OdooSource`, so the xlsx file can later be replaced by an API
// (Python `audit/fetch/odoo.py`, `OdooSource` protocol).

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

/** The file exists but is not a readable xlsx workbook. */
export class OdooFileUnreadable extends Error {
  constructor(file: string, cause: unknown) {
    super(`Could not read the Odoo export ${file}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = 'OdooFileUnreadable';
  }
}
