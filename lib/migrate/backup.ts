// Online backup of the app database: `VACUUM INTO` a new file (a consistent snapshot even while the worker writes,
// thanks to WAL), then `PRAGMA integrity_check` on the copy, then keep only the newest N backups of that prefix.
// Files: `<data dir>/backups/<prefix>-YYYYMMDD-HHmmss.db` (local time, lib/db/time.ts). Used by scripts/backup.ts,
// POST /api/backup and the migration (before it writes into a database that already has data).

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getDataDir } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';

export const DEFAULT_BACKUP_PREFIX = 'audit';
export const DEFAULT_KEEP = 10;

export interface BackupOptions {
  /** Folder (default `<data dir>/backups`). */
  dir?: string;
  /** File name prefix (letters, digits, "-"); only files of this prefix are pruned. */
  prefix?: string;
  /** Newest backups of the prefix to keep (default env PDP_BACKUP_KEEP, else 10). */
  keep?: number;
  /** Timestamp to name the file (default now). */
  now?: string;
}

export interface BackupResult {
  file: string;
  bytes: number;
  integrity: 'ok';
  removed: string[];
}

export class BackupFailed extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'BackupFailed';
  }
}

export const backupDir = (): string => path.join(getDataDir(), 'backups');

function keepCount(keep: number | undefined): number {
  const v = keep ?? Number(process.env.PDP_BACKUP_KEEP ?? DEFAULT_KEEP);
  if (!Number.isInteger(v) || v < 1) throw new BackupFailed(`keep must be a whole number >= 1 (got ${String(keep ?? process.env.PDP_BACKUP_KEEP)})`);
  return v;
}

/** `<prefix>-YYYYMMDD-HHmmss[-n].db` that does not exist yet. */
function freshName(dir: string, prefix: string, now: string): string {
  const stamp = now.replace(/[-:]/g, '').replace('T', '-');
  for (let n = 1; ; n++) {
    const file = path.join(dir, `${prefix}-${stamp}${n > 1 ? `-${n}` : ''}.db`);
    if (!fs.existsSync(file)) return file;
  }
}

/** `PRAGMA integrity_check` of a database file: "ok" or the problems. */
export function integrityCheck(file: string): string {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    return (db.pragma('integrity_check') as { integrity_check: string }[]).map((r) => r.integrity_check).join('; ');
  } finally {
    db.close();
  }
}

/**
 * Remove all but the newest `keep` backups of `prefix` in `dir`; returns the removed files. Newest = latest time in the
 * name, then the highest `-n` (a second backup in the same second): text order would put `x.db` after `x-2.db`.
 */
export function pruneBackups(dir: string, prefix: string, keep: number): string[] {
  const own = new RegExp(`^${prefix.replace(/[^A-Za-z0-9-]/g, '\\$&')}-(\\d{8})-(\\d{6})(?:-(\\d+))?\\.db$`);
  const files = fs.readdirSync(dir).flatMap((f) => {
    const m = own.exec(f);
    return m ? [{ f, stamp: `${m[1]}${m[2]}`, n: Number(m[3] ?? 1) }] : [];
  }).sort((a, b) => (a.stamp === b.stamp ? b.n - a.n : a.stamp < b.stamp ? 1 : -1)).map((x) => x.f);
  const removed = files.slice(keep).map((f) => path.join(dir, f));
  for (const f of removed) fs.rmSync(f, { force: true });
  return removed;
}

/** Back up the open database `sqlite` (never `:memory:`). Throws BackupFailed; a copy that fails the check is deleted. */
export function backupDatabase(sqlite: Database.Database, opts: BackupOptions = {}): BackupResult {
  const prefix = opts.prefix ?? DEFAULT_BACKUP_PREFIX;
  if (!/^[A-Za-z0-9-]+$/.test(prefix)) throw new BackupFailed(`invalid backup prefix "${prefix}"`);
  if (sqlite.memory) throw new BackupFailed('an in-memory database cannot be backed up');
  const keep = keepCount(opts.keep);
  const dir = opts.dir ?? backupDir();
  fs.mkdirSync(dir, { recursive: true });
  const file = freshName(dir, prefix, opts.now ?? nowIso());
  try {
    sqlite.prepare('VACUUM INTO ?').run(file);
  } catch (err) {
    fs.rmSync(file, { force: true });
    throw new BackupFailed(`VACUUM INTO ${file} failed: ${(err as Error).message}`, { cause: err });
  }
  const integrity = integrityCheck(file);
  if (integrity !== 'ok') {
    fs.rmSync(file, { force: true });
    throw new BackupFailed(`the backup failed PRAGMA integrity_check (${integrity}); nothing was kept`);
  }
  return { file, bytes: fs.statSync(file).size, integrity: 'ok', removed: pruneBackups(dir, prefix, keep) };
}
