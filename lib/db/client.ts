import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { runMigrations } from './migrate';
import { applyPragmas, BUSY_TIMEOUT_MS } from './pragmas';
import { getDbFilePath } from './paths';
import * as schema from './schema';

export type AppDb = BetterSQLite3Database<typeof schema>;

export interface DbHandle {
  /** Drizzle: every normal query goes through this. */
  db: AppDb;
  /** Raw connection: only for pragma, VACUUM INTO and the atomic job claim. */
  sqlite: Database.Database;
  file: string;
}

export interface OpenOptions {
  /** Apply pending migrations after opening (default true). */
  migrate?: boolean;
}

export function openDatabase(file: string, opts: OpenOptions = {}): DbHandle {
  const inMemory = file === ':memory:';
  if (!inMemory) fs.mkdirSync(path.dirname(file), { recursive: true });

  const sqlite = new Database(file, { timeout: BUSY_TIMEOUT_MS });
  try {
    applyPragmas(sqlite, { inMemory });
    const handle: DbHandle = { db: drizzle(sqlite, { schema }), sqlite, file };
    if (opts.migrate ?? true) runMigrations(handle);
    return handle;
  } catch (err) {
    sqlite.close();
    throw err;
  }
}

export function closeHandle(handle: DbHandle): void {
  if (handle.sqlite.open) handle.sqlite.close();
}

// One connection per process. Cached on globalThis so Next.js HMR reloads do not stack
// connections. Opened lazily so `next build` never touches the database file.
const globalForDb = globalThis as typeof globalThis & { __pdpAuditDb?: DbHandle };

export function getDbHandle(): DbHandle {
  const cached = globalForDb.__pdpAuditDb;
  if (cached?.sqlite.open) return cached;
  const handle = openDatabase(getDbFilePath());
  globalForDb.__pdpAuditDb = handle;
  return handle;
}

/**
 * Make `handle` the connection getDbHandle() returns in this process: a process that opened its own connection (the
 * worker, the CLI) registers it, so code reading the default database (the rules, loadAllRules) does not open a second one.
 */
export function setProcessDbHandle(handle: DbHandle): void {
  globalForDb.__pdpAuditDb = handle;
}

export function getDb(): AppDb {
  return getDbHandle().db;
}

export function getSqlite(): Database.Database {
  return getDbHandle().sqlite;
}

export function closeDb(): void {
  const cached = globalForDb.__pdpAuditDb;
  if (cached) closeHandle(cached);
  globalForDb.__pdpAuditDb = undefined;
}
