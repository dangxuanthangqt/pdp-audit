import fs from 'node:fs';
import path from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { DbHandle } from './client';
import { getMigrationsDir } from './paths';
import { sleepSync } from './sleep-sync';
import { nowIso } from './time';

const ATTEMPTS = 5;
const BACKOFF_MS = 150;

function appliedCount(handle: Pick<DbHandle, 'sqlite'>): number {
  const exists = handle.sqlite
    .prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'")
    .get();
  if (!exists) return 0;
  return (handle.sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n;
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

/**
 * Apply pending migrations. Drizzle's migrator opens its own transaction, so when the web
 * app and the worker start together the loser of the race can fail with "database is
 * locked". If the winner already applied everything we are done; otherwise back off and retry.
 */
export function runMigrations(
  handle: Pick<DbHandle, 'db' | 'sqlite' | 'file'>,
  migrationsFolder: string = getMigrationsDir(),
): void {
  const total = readMigrationFiles({ migrationsFolder }).length;
  const pending = () => Math.max(total - appliedCount(handle), 0);
  if (pending() > 0 && appliedCount(handle) > 0) backupBeforeMigrate(handle);

  for (let attempt = 1; ; attempt++) {
    try {
      migrate(handle.db, { migrationsFolder });
      return;
    } catch (err) {
      if (pending() === 0) return;
      if (attempt >= ATTEMPTS) throw err;
      sleepSync(BACKOFF_MS * attempt);
    }
  }
}
