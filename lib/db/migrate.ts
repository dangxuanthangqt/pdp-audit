import fs from 'node:fs';
import path from 'node:path';
import { migrate as drizzleMigrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { DbHandle } from './client';
import { getMigrationsDir } from './paths';
import { sleepSync } from './sleep-sync';
import { nowIso } from './time';

const ATTEMPTS = 5;
const BACKOFF_MS = 150;

interface AppliedMigration {
  hash: string;
  created_at: number;
}

function appliedMigrations(handle: Pick<DbHandle, 'sqlite'>): AppliedMigration[] {
  const exists = handle.sqlite
    .prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'")
    .get();
  if (!exists) return [];
  return handle.sqlite.prepare('select hash, created_at from __drizzle_migrations order by id').all() as AppliedMigration[];
}

/** How many migrations the database has applied (0 for a new file). */
export const appliedMigrationCount = (handle: Pick<DbHandle, 'sqlite'>): number => appliedMigrations(handle).length;

export class IncompatibleSchemaError extends Error {
  constructor(file: string, detail: string) {
    super(
      `Database ${file} has an incompatible schema (${detail}). Do not delete it: it may hold reviews and sign-offs. ` +
        'Stop the web app and the worker, keep a copy (`npm run db:backup` with the version that created it), ' +
        'and restore a database from the backups folder made by this version, or ask the maintainer to migrate it.',
    );
    this.name = 'IncompatibleSchemaError';
  }
}

/**
 * The applied migrations must be a prefix of the bundled ones (same hash and timestamp, in order).
 * Anything else means the init migration was edited in place (or the file comes from a newer build):
 * Drizzle would re-run it, hit "already exists", and the database would silently keep the old schema.
 */
function assertCompatible(
  handle: Pick<DbHandle, 'sqlite' | 'file'>,
  bundled: { hash: string; folderMillis: number }[],
): void {
  const applied = appliedMigrations(handle);
  if (applied.length > bundled.length) {
    throw new IncompatibleSchemaError(handle.file, `${applied.length} migrations applied, this build knows ${bundled.length}`);
  }
  applied.forEach((row, i) => {
    const want = bundled[i]!;
    if (row.hash !== want.hash || row.created_at !== want.folderMillis) {
      throw new IncompatibleSchemaError(handle.file, `applied migration #${i} does not match the bundled one`);
    }
  });
}

/**
 * better-sqlite3 error codes for a competing writer: SQLITE_BUSY, SQLITE_BUSY_SNAPSHOT, SQLITE_LOCKED...
 * Drizzle wraps driver errors in a DrizzleQueryError, so look through the `cause` chain.
 */
function isBusyError(err: unknown): boolean {
  for (let e = err, depth = 0; e instanceof Error && depth < 5; e = e.cause, depth++) {
    const code = (e as NodeJS.ErrnoException).code;
    if (typeof code === 'string' && /^SQLITE_(BUSY|LOCKED)/.test(code)) return true;
  }
  return false;
}

/**
 * Drizzle is forward-only: before applying a migration to a database that already has data
 * (at least one applied migration), copy it with VACUUM INTO so a bad migration can be undone.
 * Backups land in `<data dir>/backups/pre-migrate-<local time>-<pid>.db`.
 */
function backupBeforeMigrate(handle: Pick<DbHandle, 'sqlite' | 'file'>): void {
  if (handle.file === ':memory:') return;
  const dir = path.join(path.dirname(handle.file), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = nowIso().replace(/:/g, '-'); // ':' is not allowed in Windows file names
  handle.sqlite.prepare('VACUUM INTO ?').run(path.join(dir, `pre-migrate-${stamp}-${process.pid}.db`));
}

/** Drizzle's migrator for better-sqlite3; injectable so the race branches can be tested deterministically. */
export type MigrateFn = (db: DbHandle['db'], config: { migrationsFolder: string }) => void;

export interface MigrateDeps {
  migrate?: MigrateFn;
  /** Back-off between busy retries (default: block the thread, startup only). */
  sleep?: (ms: number) => void;
}

/**
 * Drizzle reports "Failed to run the query '...'" and keeps the driver error (syntax error, disk full, locked) only in
 * `cause`. Append the cause chain to the message so `db:migrate`, the worker and the web app print the real reason.
 */
function withCause(err: unknown): unknown {
  if (!(err instanceof Error)) return err;
  const causes: string[] = [];
  for (let e = err.cause, depth = 0; e instanceof Error && depth < 5; e = e.cause, depth++) {
    const code = (e as NodeJS.ErrnoException).code;
    if (!err.message.includes(e.message)) causes.push(code ? `${e.message} (${code})` : e.message);
  }
  if (causes.length) err.message = `${err.message}: ${causes.join(': ')}`;
  return err;
}

/**
 * Apply pending migrations. Drizzle's migrator opens its own transaction (it cannot be nested), so
 * when the web app and the worker start together the loser of the race fails with "database is
 * locked" or, after reading a stale snapshot, "table already exists". An error is accepted only
 * when the database is then PROVEN complete: every bundled migration applied, with the same hash
 * and timestamp (the winner did the work). Anything else is thrown: a schema mismatch as
 * IncompatibleSchemaError, a real migration error as is, and busy errors only after ATTEMPTS retries.
 */
export function runMigrations(
  handle: Pick<DbHandle, 'db' | 'sqlite' | 'file'>,
  migrationsFolder: string = getMigrationsDir(),
  deps: MigrateDeps = {},
): void {
  const { migrate = drizzleMigrate, sleep = sleepSync } = deps;
  const bundled = readMigrationFiles({ migrationsFolder });
  assertCompatible(handle, bundled);
  const applied = () => appliedMigrations(handle).length;
  if (applied() > 0 && applied() < bundled.length) backupBeforeMigrate(handle);

  for (let attempt = 1; ; attempt++) {
    try {
      migrate(handle.db, { migrationsFolder });
      return;
    } catch (err) {
      assertCompatible(handle, bundled);
      if (applied() === bundled.length) return; // verified complete: a concurrent starter applied it
      if (!isBusyError(err) || attempt >= ATTEMPTS) throw withCause(err);
      sleep(BACKOFF_MS * attempt);
    }
  }
}
