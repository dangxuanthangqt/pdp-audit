// Migration 0001 on a database that already has data (made by a build that knows only 0000): a `pre-migrate-*`
// backup first, the 5 new tables created empty, every old table byte for byte; opening again does nothing; three
// processes opening the old database together all succeed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { migrationsUpTo, oldTablesFingerprint, seedOldTables, tableNames } from './helpers/rules-migration-fixtures';
import { useTempDb } from './helpers/temp-db';

const NEW_TABLES = ['odoo_known_values', 'rule_change_sets', 'rule_changes', 'rule_product_types', 'rule_shared'];

describe('migration 0001 on an existing database', () => {
  const temp = useTempDb();

  /** A database file made and filled by the build before 0001. */
  function oldDatabase(): { file: string; fingerprint: ReturnType<typeof oldTablesFingerprint> } {
    const root = temp.newDir();
    const file = path.join(root, 'pdp-audit.db');
    const h = openDatabase(file, { migrate: false });
    runMigrations(h, migrationsUpTo(temp.newDir(), 0));
    seedOldTables(h);
    const fingerprint = oldTablesFingerprint(h);
    closeHandle(h);
    return { file, fingerprint };
  }
  const backups = (file: string) => (fs.existsSync(path.join(path.dirname(file), 'backups')) ? fs.readdirSync(path.join(path.dirname(file), 'backups')) : []);
  const applied = (h: ReturnType<typeof openDatabase>) => h.sqlite.prepare('select hash, created_at from __drizzle_migrations order by id').all();

  it('backs up, adds the 5 tables empty, leaves the old tables as they were; a second open does nothing', () => {
    const { file, fingerprint } = oldDatabase();
    const h = temp.open(file);
    expect(backups(file)).toEqual([expect.stringMatching(/^pre-migrate-.*\.db$/)]);
    for (const t of NEW_TABLES) expect(h.sqlite.prepare(`select count(*) as n from "${t}"`).get(), t).toEqual({ n: 0 });
    expect(tableNames(h)).toEqual(expect.arrayContaining(NEW_TABLES));
    expect(oldTablesFingerprint(h)).toEqual(fingerprint);
    expect(h.sqlite.pragma('integrity_check', { simple: true })).toBe('ok');
    const firstApplied = applied(h);
    expect(firstApplied).toHaveLength(3); // 0000, 0001 and 0002 (0002 has its own tests: migration-0002-rollback)
    closeHandle(h);

    const again = temp.open(file);
    expect(applied(again)).toEqual(firstApplied);
    expect(backups(file)).toHaveLength(1);
    expect(oldTablesFingerprint(again)).toEqual(fingerprint);
  });

  it('the backup is the database before 0001: old data, no new table', () => {
    const { file, fingerprint } = oldDatabase();
    temp.open(file);
    const copy = temp.adopt(openDatabase(path.join(path.dirname(file), 'backups', backups(file)[0]!), { migrate: false }));
    expect(tableNames(copy).filter((t) => NEW_TABLES.includes(t))).toEqual([]);
    expect(oldTablesFingerprint(copy)).toEqual(fingerprint);
  });

  it('web and worker opening the old database together both end with 0001 applied', async () => {
    const script = path.join(process.cwd(), 'tests', 'unit', 'db', 'helpers', 'open-fresh-db.ts');
    const { file, fingerprint } = oldDatabase();
    const exits = await Promise.all(
      [0, 1, 2].map(
        () =>
          new Promise<{ code: number | null; stderr: string }>((resolve) => {
            const child = spawn(process.execPath, ['--import', 'tsx', script, file], { stdio: ['ignore', 'ignore', 'pipe'] });
            let stderr = '';
            child.stderr.on('data', (d) => (stderr += d));
            child.on('close', (code) => resolve({ code, stderr }));
          }),
      ),
    );
    expect(exits).toEqual([0, 1, 2].map(() => ({ code: 0, stderr: '' })));
    const h = temp.open(file);
    expect(applied(h)).toHaveLength(3);
    expect(oldTablesFingerprint(h)).toEqual(fingerprint);
  }, 60_000);
});
