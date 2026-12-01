import fs from 'node:fs';
import path from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { getMigrationsDir } from '@/lib/db/paths';
import { useTempDb } from './helpers/temp-db';

/** A migrations folder holding a single `0000_init` with the given SQL (stands in for an old pre-release schema). */
function writeMigrations(root: string, name: string, sql: string, when: number): string {
  const dir = path.join(root, name);
  fs.mkdirSync(path.join(dir, 'meta'), { recursive: true });
  fs.writeFileSync(path.join(dir, '0000_init.sql'), sql);
  fs.writeFileSync(
    path.join(dir, 'meta', '_journal.json'),
    JSON.stringify({ version: '7', dialect: 'sqlite', entries: [{ idx: 0, version: '6', when, tag: '0000_init', breakpoints: true }] }),
  );
  return dir;
}

const appliedRows = (h: { sqlite: import('better-sqlite3').Database }) =>
  h.sqlite.prepare('select hash, created_at from __drizzle_migrations order by id').all();

describe('migration compatibility', () => {
  const temp = useTempDb();

  it('migrates a fresh database and is idempotent on re-run', () => {
    const file = path.join(temp.newDir(), 'fresh.db');
    const handle = temp.open(file);
    const first = appliedRows(handle);
    expect(first).toHaveLength(readMigrationFiles({ migrationsFolder: getMigrationsDir() }).length);
    runMigrations(handle);
    runMigrations(handle);
    expect(appliedRows(handle)).toEqual(first);
    expect(fs.existsSync(path.join(path.dirname(file), 'backups'))).toBe(false);
  });

  it('refuses a database created by an incompatible pre-release schema (no silent skip)', () => {
    const root = temp.newDir();
    const file = path.join(root, 'old.db');
    // Same tag, different SQL and timestamp: what an in-place edit of 0000_init looks like to an existing DB.
    const oldDir = writeMigrations(root, 'old', 'CREATE TABLE `meta` (`key` text PRIMARY KEY NOT NULL, `legacy` text);\n', 1796037275131);
    const old = openDatabase(file, { migrate: false });
    runMigrations(old, oldDir);
    closeHandle(old);

    expect(() => openDatabase(file)).toThrow(/incompatible schema.*Do not delete it.*db:backup.*backups/s);
    expect(() => openDatabase(file)).not.toThrow(/delete it \(/);

    const check = openDatabase(file, { migrate: false }); // still the old schema, untouched
    temp.adopt(check);
    expect(check.sqlite.prepare("select count(*) as n from pragma_table_info('meta') where name = 'legacy'").get()).toEqual({ n: 1 });
    expect(appliedRows(check)).toHaveLength(1);
  });

  it('refuses a database that applied more migrations than this build knows', () => {
    const root = temp.newDir();
    const handle = temp.open(path.join(root, 'newer.db'));
    handle.sqlite
      .prepare('insert into __drizzle_migrations(hash, created_at) values (?, ?)')
      .run('from-a-newer-build', Date.now() + 10_000);
    expect(() => runMigrations(handle)).toThrow(/incompatible/);
  });

  it('throws a real migration error at once instead of retrying or swallowing it', () => {
    const root = temp.newDir();
    const handle = temp.adopt(openDatabase(path.join(root, 'bad.db'), { migrate: false }));
    const badDir = writeMigrations(root, 'bad', 'THIS IS NOT SQL;\n', Date.now() + 20_000);
    const started = Date.now();
    expect(() => runMigrations(handle, badDir)).toThrow(/Failed to run the query/);
    expect(Date.now() - started).toBeLessThan(400); // the busy back-off alone would take 150 ms x 1+2+3+4
    expect(appliedRows(handle)).toHaveLength(0);
  });
});
