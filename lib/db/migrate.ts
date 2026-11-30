import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { DbHandle } from './client';
import { getMigrationsDir } from './paths';
import { sleepSync } from './sleep-sync';

const ATTEMPTS = 5;
const BACKOFF_MS = 150;

function pendingCount(handle: Pick<DbHandle, 'sqlite'>): number {
  const total = readMigrationFiles({ migrationsFolder: getMigrationsDir() }).length;
  const exists = handle.sqlite
    .prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'")
    .get();
  if (!exists) return total;
  const applied = (handle.sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n;
  return Math.max(total - applied, 0);
}

/**
 * Apply pending migrations. Drizzle's migrator opens its own transaction, so when the web
 * app and the worker start together the loser of the race can fail with "database is
 * locked". If the winner already applied everything we are done; otherwise back off and retry.
 */
export function runMigrations(handle: Pick<DbHandle, 'db' | 'sqlite'>): void {
  for (let attempt = 1; ; attempt++) {
    try {
      migrate(handle.db, { migrationsFolder: getMigrationsDir() });
      return;
    } catch (err) {
      if (pendingCount(handle) === 0) return;
      if (attempt >= ATTEMPTS) throw err;
      sleepSync(BACKOFF_MS * attempt);
    }
  }
}
