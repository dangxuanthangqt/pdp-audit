// An uploaded Odoo export, judged and loaded by the worker (decision W1: the web route only stores the file and runs
// the cheap archive guard). Order: archive guard again → full validation → `odoo_imports` row → load. The row is
// written only once the verdict is known, so a worker that dies while validating leaves no "valid" row behind and the
// file is never picked up again by the load at the start of other jobs (see odoo-sources.ts for a death while loading).

import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooImports } from '@/lib/db/schema/odoo';
import type { NotifyFn } from '@/lib/domain/injectables';
import { XlsxOdooSource } from '@/lib/sources/odoo-file';
import { OdooColumnError, OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { validateOdooFile, type OdooValidation } from '@/lib/sources/odoo-validate';
import { guardXlsxArchive, XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';
import { baselineOnlyHook } from '@/lib/odoo-values/odoo-values-baseline';
import { getMeta } from './meta';
import { loadOdoo, type OdooLoadHook, type OdooLoadResult } from './odoo-load';
import { settleUnfinishedLoad } from './odoo-sources';
import { uploadFile } from './odoo-upload-paths';

/** The upload was refused; the message is safe to show (no path, no library text). */
export class OdooImportRejected extends Error {
  constructor(readonly reasons: string[]) {
    super(`Odoo export rejected: ${reasons.join(' ')}`);
    this.name = 'OdooImportRejected';
  }
}

export interface OdooUpload {
  /** Relative to the data dir, inside `odoo/uploads/` (what the upload route stored). */
  storedPath: string;
  originalName: string;
  uploadedAt: string;
}

function record(h: DbHandle, up: OdooUpload, v: Pick<OdooValidation, 'status' | 'exportDate' | 'rowCount' | 'activeOnlineCount'>, warnings: string[]): number {
  return h.db.insert(odooImports).values({
    storedPath: up.storedPath, originalName: up.originalName, exportDate: v.exportDate, uploadedAt: up.uploadedAt,
    rowCount: v.rowCount, activeOnlineCount: v.activeOnlineCount, warnings, status: v.status, loadedAt: null,
  }).returning({ id: odooImports.id }).get().id;
}

const rejectedVerdict = { status: 'rejected' as const, exportDate: null, rowCount: 0, activeOnlineCount: 0 };

export interface OdooImportResult {
  importId: number;
  validation: OdooValidation;
  load: OdooLoadResult;
}

/** Judge and load one upload. Throws OdooImportRejected (after recording a `rejected` row) for a bad file. */
export async function importOdooUpload(h: DbHandle, up: OdooUpload, progress?: NotifyFn, recordValues?: OdooLoadHook): Promise<OdooImportResult> {
  const file = uploadFile(up.storedPath);
  settleUnfinishedLoad(h); // an earlier load that killed the worker is rejected first, before this one sets its own marker
  progress?.(`Checking the Odoo export ${up.originalName} …`);
  try {
    await guardXlsxArchive(file);
  } catch (e) {
    if (!(e instanceof XlsxArchiveRejected)) throw e;
    record(h, up, rejectedVerdict, [e.message]);
    throw new OdooImportRejected([e.message]);
  }
  const validation = await validateOdooFile(file, { originalName: up.originalName });
  if (validation.status === 'rejected') {
    record(h, up, validation, [...validation.errors, ...validation.warnings]);
    throw new OdooImportRejected(validation.errors);
  }
  const importId = record(h, up, validation, validation.warnings);
  progress?.(`Loading the Odoo export ${up.originalName} (${validation.rowCount} products) …`);
  let load: OdooLoadResult;
  try {
    load = await loadOdoo(h, new XlsxOdooSource({ path: file }), { force: true, progress, recordValues: recordValues ?? baselineOnlyHook });
  } catch (e) {
    if (!(e instanceof OdooFileUnreadable || e instanceof XlsxArchiveRejected || e instanceof OdooColumnError)) throw e;
    h.db.update(odooImports).set({ status: 'rejected', warnings: [...validation.warnings, e.message] }).where(eq(odooImports.id, importId)).run();
    throw new OdooImportRejected([e.message]);
  }
  h.db.update(odooImports).set({ loadedAt: getMeta(h.db, 'odoo_loaded_at') }).where(eq(odooImports.id, importId)).run();
  return { importId, validation, load };
}
