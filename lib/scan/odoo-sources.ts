// Which Odoo export the jobs load, and the load at the start of catalog / scan / season jobs (Python
// `data.load_odoo(conn)` before the work: reload only when the file name or date changed).
//
// Source: the newer (file time, Python's "newest file wins") of the latest VALID upload (`odoo_imports`, file still on
// disk) and the newest `*.xlsx` dropped in `<data>/odoo/` (the Python tool's folder); a tie goes to the upload (it was
// validated), and a dropped file that crashed the worker before loses to an upload. With neither, a database that
// already holds Odoo rows (migrated from Python) keeps using them; an empty one fails like Python's OdooFileMissing.
//
// A load the worker never finished (it died, e.g. out of memory on an archive that lies about its size) is never
// retried automatically: an upload is marked `rejected`, a dropped file is remembered in `meta.odoo_crashed` and
// refused until it changes or a forced load is asked for. So a bad file cannot crash the worker job after job.

import fs from 'node:fs';
import path from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooImports, odooProducts } from '@/lib/db/schema/odoo';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { OdooSource } from '@/lib/domain/odoo-product';
import { newestExport, odooDir, OdooColumnError, OdooFileMissing, OdooFileUnreadable, XlsxOdooSource } from '@/lib/sources/odoo-file';
import { deleteMeta, getMeta, setMeta } from './meta';
import { baselineOnlyHook } from '@/lib/odoo-values/odoo-values-baseline';
import { resolveStoredPath } from './odoo-upload-paths';
import { clearUnfinishedOdooLoad, loadOdoo, unfinishedOdooLoad, type OdooLoadHook, type OdooLoadResult } from './odoo-load';

export const CRASHED_KEY = 'odoo_crashed';
export const CRASH_REASON = 'The worker stopped while loading this export (it may need more memory than the machine has).';

export class OdooLoadRefused extends Error {
  constructor(name: string) {
    super(`Odoo export ${name} was not loaded: ${CRASH_REASON} Put a newer export in place, or run "odoo --force" to try it again.`);
    this.name = 'OdooLoadRefused';
  }
}

export interface OdooCandidate {
  source: OdooSource;
  /** odoo_imports.id when the source is an upload. */
  importId: number | null;
  /** The workbook file (its time decides between an upload and a dropped file). */
  file: string;
}

/** The latest valid upload whose file is still on disk. */
function latestUpload(h: DbHandle): OdooCandidate | null {
  const uploads = h.db.select({ id: odooImports.id, storedPath: odooImports.storedPath }).from(odooImports)
    .where(eq(odooImports.status, 'valid')).orderBy(desc(odooImports.id)).all();
  for (const u of uploads) {
    const file = resolveStoredPath(u.storedPath);
    if (fs.existsSync(file)) return { source: new XlsxOdooSource({ path: file }), importId: u.id, file };
  }
  return null;
}

/** The newest export dropped in `dropDir`, or null. */
function droppedExport(dropDir: string): OdooCandidate | null {
  try {
    const file = newestExport(dropDir);
    return { source: new XlsxOdooSource({ path: file }), importId: null, file };
  } catch (e) {
    if (e instanceof OdooFileMissing) return null;
    throw e;
  }
}

const keyOf = (source: OdooSource): string => source.describe().join('|');
const mtimeOf = (c: OdooCandidate): number => fs.statSync(c.file).mtimeMs;

/** The export the next load would use (see header), or null when there is none. */
export function currentOdooSource(h: DbHandle, dropDir: string = odooDir()): OdooCandidate | null {
  const upload = latestUpload(h);
  const dropped = droppedExport(dropDir);
  if (!upload || !dropped) return upload ?? dropped;
  const droppedWins = mtimeOf(dropped) > mtimeOf(upload) && getMeta(h.db, CRASHED_KEY) !== keyOf(dropped.source);
  return droppedWins ? dropped : upload;
}

/** A load that never finished: reject that upload, or remember the dropped file so it is not tried again. */
export function settleUnfinishedLoad(h: DbHandle): void {
  const crashed = unfinishedOdooLoad(h);
  if (!crashed) return;
  const uploads = h.db.select({ id: odooImports.id, storedPath: odooImports.storedPath, warnings: odooImports.warnings })
    .from(odooImports).where(eq(odooImports.status, 'valid')).all();
  const upload = uploads.find((u) => path.basename(u.storedPath) === crashed.source);
  h.db.transaction((tx) => {
    if (upload) {
      tx.update(odooImports).set({ status: 'rejected', warnings: [...(upload.warnings ?? []), CRASH_REASON] })
        .where(and(eq(odooImports.id, upload.id), eq(odooImports.status, 'valid'))).run();
    } else {
      setMeta(tx, CRASHED_KEY, `${crashed.source}|${crashed.date}`);
    }
  });
  clearUnfinishedOdooLoad(h);
}

/**
 * Load the current export when it is new (or `force`). Returns null when no file exists but Odoo rows are already
 * loaded. Throws OdooFileMissing with no file and no rows, OdooLoadRefused for a file that crashed the worker before.
 */
export async function ensureOdooLoaded(
  h: DbHandle, opts: { force?: boolean; progress?: NotifyFn; dropDir?: string; recordValues?: OdooLoadHook } = {},
): Promise<OdooLoadResult | null> {
  settleUnfinishedLoad(h);
  const candidate = currentOdooSource(h, opts.dropDir);
  if (candidate === null) {
    const loaded = h.db.select({ sku: odooProducts.sku }).from(odooProducts).limit(1).get() !== undefined;
    if (!loaded) throw new OdooFileMissing(`No Odoo export (.xlsx) found: upload one on the Sources page (or put it in ${opts.dropDir ?? odooDir()})`);
    opts.progress?.(`No Odoo export file found; using the Odoo data already loaded (${getMeta(h.db, 'odoo_source') ?? 'unknown source'})`);
    return null;
  }
  const key = keyOf(candidate.source);
  if (!opts.force && candidate.importId === null && getMeta(h.db, CRASHED_KEY) === key) {
    throw new OdooLoadRefused(candidate.source.describe()[0]);
  }
  // No recorder given (scan, season, catalog, image-prepare): still take the baseline (odoo-values-baseline.ts).
  const result = await loadOdoo(h, candidate.source, { force: opts.force, progress: opts.progress, recordValues: opts.recordValues ?? baselineOnlyHook });
  if (result.reloaded && getMeta(h.db, CRASHED_KEY) === key) deleteMeta(h.db, CRASHED_KEY); // a forced retry worked
  if (result.reloaded && candidate.importId !== null) {
    h.db.update(odooImports).set({ loadedAt: getMeta(h.db, 'odoo_loaded_at') }).where(eq(odooImports.id, candidate.importId)).run();
  }
  return result;
}

/** The Odoo export cannot be used (Python `_ensure_odoo`: OdooColumnError, OdooFileMissing; plus unreadable / refused files). */
export const isOdooProblem = (e: unknown): e is Error =>
  e instanceof OdooFileMissing || e instanceof OdooColumnError || e instanceof OdooFileUnreadable || e instanceof OdooLoadRefused;
