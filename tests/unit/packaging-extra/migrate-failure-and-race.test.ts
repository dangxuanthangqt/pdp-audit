// runMigrations failure paths, deterministic (phase 10 R4 + R5): the real cause is in the message, a busy error is
// retried with the back-off, and an error is accepted only when the database is then proven complete.
import fs from 'node:fs';
import path from 'node:path';
import { migrate as drizzleMigrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '@/lib/db/client';
import { runMigrations, type MigrateFn } from '@/lib/db/migrate';
import { getMigrationsDir } from '@/lib/db/paths';
import { useTempDb } from '../db/helpers/temp-db';

const applied = (h: { sqlite: import('better-sqlite3').Database }): number => {
  const exists = h.sqlite.prepare("select 1 from sqlite_master where name = '__drizzle_migrations'").get();
  return exists ? (h.sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n : 0;
};

/** What Drizzle throws when the driver reports a competing writer: the SQLITE_BUSY sits in `cause`. */
function busyError(): Error {
  const driver = Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' });
  return new Error('Failed to run the query', { cause: driver });
}

describe('runMigrations failure paths', () => {
  const temp = useTempDb();
  const fresh = () => temp.adopt(openDatabase(path.join(temp.newDir(), 'app.db'), { migrate: false }));
  const bundled = fs.readdirSync(getMigrationsDir()).filter((f) => f.endsWith('.sql')).length;

  it('R4: a failed migration names the driver cause Drizzle hides ("near THIS: syntax error")', () => {
    const root = temp.newDir();
    const dir = path.join(root, 'bad');
    fs.mkdirSync(path.join(dir, 'meta'), { recursive: true });
    fs.writeFileSync(path.join(dir, '0000_init.sql'), 'THIS IS NOT SQL;\n');
    const journal = { version: '7', dialect: 'sqlite', entries: [{ idx: 0, version: '6', when: Date.now(), tag: '0000_init', breakpoints: true }] };
    fs.writeFileSync(path.join(dir, 'meta', '_journal.json'), JSON.stringify(journal));
    const h = fresh();
    expect(() => runMigrations(h, dir)).toThrow(/Failed to run the query.*near "THIS": syntax error/s);
  });

  it('R5: a busy error is retried with the back-off, then the migration applies', () => {
    const h = fresh();
    const sleeps: number[] = [];
    let calls = 0;
    const migrate: MigrateFn = (db, cfg) => {
      calls++;
      if (calls <= 2) throw busyError();
      drizzleMigrate(db, cfg);
    };
    runMigrations(h, getMigrationsDir(), { migrate, sleep: (ms) => sleeps.push(ms) });
    expect({ calls, sleeps, applied: applied(h) }).toEqual({ calls: 3, sleeps: [150, 300], applied: bundled });
  });

  it('R5: still busy after 5 attempts: thrown, with the driver cause in the message', () => {
    const h = fresh();
    const sleeps: number[] = [];
    let calls = 0;
    const migrate: MigrateFn = () => {
      calls++;
      throw busyError();
    };
    expect(() => runMigrations(h, getMigrationsDir(), { migrate, sleep: (ms) => sleeps.push(ms) })).toThrow(/database is locked/);
    expect({ calls, sleeps, applied: applied(h) }).toEqual({ calls: 5, sleeps: [150, 300, 450, 600], applied: 0 });
  });

  it('R5: an error after a concurrent starter completed the schema is accepted (verified complete)', () => {
    const h = fresh();
    let calls = 0;
    const migrate: MigrateFn = (db, cfg) => {
      calls++;
      drizzleMigrate(db, cfg); // the winner applies everything ...
      throw new Error('table `meta` already exists'); // ... and this starter read a stale snapshot
    };
    expect(() => runMigrations(h, getMigrationsDir(), { migrate, sleep: () => undefined })).not.toThrow();
    expect({ calls, applied: applied(h) }).toEqual({ calls: 1, applied: bundled });
  });

  it('R5: a non-busy error on an incomplete database is thrown at once, never retried', () => {
    const h = fresh();
    let calls = 0;
    const migrate: MigrateFn = () => {
      calls++;
      throw new Error('disk I/O error');
    };
    expect(() => runMigrations(h, getMigrationsDir(), { migrate, sleep: () => undefined })).toThrow(/disk I\/O error/);
    expect(calls).toBe(1);
  });
});
