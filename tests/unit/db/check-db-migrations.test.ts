// `npm run db:check-migrations -- --db <copy>`: the pre-flight before releasing a build with a new migration. Read-only
// (the database file keeps its bytes and mtime), OK + what will apply when the applied migrations are a prefix of this
// build's, MISMATCH with exit 1 otherwise (e.g. a database made before an in-place edit of 0000_init).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { migrationsUpTo, seedOldTables } from './helpers/rules-migration-fixtures';
import { useTempDb } from './helpers/temp-db';

const run = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'scripts', 'check-db-migrations.ts'), ...args], { encoding: 'utf8' });
const stamp = (file: string) => [createHash('sha256').update(fs.readFileSync(file)).digest('hex'), fs.statSync(file).mtimeMs];

describe('scripts/check-db-migrations.ts (real process)', () => {
  const temp = useTempDb();

  /** A database migrated with `dir`, holding a little data, closed. */
  function made(dir: string): string {
    const file = path.join(temp.newDir(), 'copy.db');
    const h = openDatabase(file, { migrate: false });
    runMigrations(h, dir);
    seedOldTables(h);
    closeHandle(h);
    return file;
  }

  it('a database of the previous build: OK, 0000 matches, 0001 and 0002 will apply; the file is not touched', () => {
    const file = made(migrationsUpTo(temp.newDir(), 0));
    const before = stamp(file);
    const r = run('--db', file);
    expect([r.status, r.stdout.trim()]).toEqual([0, 'OK: applied 0000_init matches, 0001_rules_tables, 0002_rule_drafts_and_notes will apply']);
    expect(stamp(file)).toEqual(before);
  }, 30_000);

  it('an up-to-date database: OK, nothing will apply', () => {
    const file = path.join(temp.newDir(), 'current.db');
    closeHandle(openDatabase(file));
    expect(run('--db', file).stdout.trim()).toBe('OK: applied 0000_init, 0001_rules_tables, 0002_rule_drafts_and_notes match, nothing will apply');
  }, 30_000);

  it('another 0000 than this build (in-place edit before release): MISMATCH, exit 1, the file is not touched', () => {
    const dir = migrationsUpTo(temp.newDir(), 0);
    fs.appendFileSync(path.join(dir, '0000_init.sql'), '\n--> statement-breakpoint\nCREATE TABLE `legacy` (`x` text);\n');
    const file = made(dir);
    const before = stamp(file);
    const r = run('--db', file);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^MISMATCH: applied migration #0 is not this build's 0000_init \(hash [0-9a-f]{12}… vs [0-9a-f]{12}…\)/);
    expect(r.stdout).toMatch(/Do not release this build to that machine/);
    expect(stamp(file)).toEqual(before);
  }, 30_000);

  it('a database from a newer build, or with tables but no migration record: MISMATCH', () => {
    const newer = path.join(temp.newDir(), 'newer.db');
    const h = openDatabase(newer);
    h.sqlite.prepare('insert into __drizzle_migrations(hash, created_at) values (?, ?)').run('x', Date.now() + 10_000);
    closeHandle(h);
    const r = run('--db', newer);
    expect([r.status, r.stdout]).toEqual([1, expect.stringMatching(/^MISMATCH: 4 migrations applied, this build bundles 3/)]);

    const foreign = path.join(temp.newDir(), 'audit.db');
    closeHandle(openDatabase(foreign, { migrate: false }));
    const raw = openDatabase(foreign, { migrate: false });
    raw.sqlite.exec('create table products (handle text)');
    closeHandle(raw);
    expect(run('--db', foreign).stdout).toMatch(/^MISMATCH: the database has tables but no applied migration/);
  }, 30_000);

  it('bad usage or no such file: exit 2', () => {
    const usage = run();
    expect(usage.status).toBe(2);
    expect(usage.stderr).toMatch(/npm run db:backup.*build installed on that machine.*raw file copy/s);
    expect(run('--db', path.join(temp.newDir(), 'missing.db')).status).toBe(2);
  }, 30_000);
});
