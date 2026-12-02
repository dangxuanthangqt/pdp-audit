// `npm run db:rollback-rules` on a database whose latest migration is 0001: undoes it so a build that knows only 0000
// opens the database again. Refused while the web app or a worker runs, or (unless --force) when a change set came from
// somewhere else than the Python sync / seed / the app's own upgrade; since the cutover only with --force AND an
// `npm run rules:export` file of the current rules version (--export); FK-safe drop order; backup first; the old tables
// are left byte for byte.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { rollbackRulesMigration } from '@/lib/rules/history/rollback-rules-migration';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { realModel, rulesVersion } from '../rules/rule-tables-test-db';
import { oldTablesFingerprint, seedOldTables, migrationsUpTo, tableNames } from './helpers/rules-migration-fixtures';
import { useTempDb } from './helpers/temp-db';

const notRunning = async () => false;

/** A database as the build with migrations 0000 + 0001 leaves it (0002, drafts and notes, has its own tests). */
function populated(temp: ReturnType<typeof useTempDb>): DbHandle {
  const h = temp.adopt(openDatabase(path.join(temp.newDir(), 'app.db'), { migrate: false }));
  runMigrations(h, migrationsUpTo(temp.newDir(), 1));
  seedOldTables(h);
  applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'python-sync' });
  recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 3 }], { at: '2026-12-01T10:00:00', source: 'x.xlsx' });
  h.sqlite.prepare("insert into meta(key, value) values ('odoo_values_baseline_at', 'a'), ('odoo_values_for', 'b'), ('rules_import_error', 'c')").run();
  return h;
}

describe('rollbackRulesMigration', () => {
  const temp = useTempDb();

  it('drops the 5 tables (children first, foreign keys on), the listed meta keys and the 0001 row; 0000-only build opens it', async () => {
    const h = populated(temp);
    const oldBefore = oldTablesFingerprint(h);
    const res = await rollbackRulesMigration(h, { isWebRunning: notRunning });
    expect(res).toMatchObject({ status: 'rolled-back', dropped: ['rule_changes', 'rule_change_sets', 'rule_product_types', 'rule_shared', 'odoo_known_values'] });
    expect(fs.readdirSync(path.join(path.dirname(h.file), 'backups'))).toEqual([expect.stringMatching(/^pre-rules-rollback-\d{8}-\d{6}\.db$/)]);
    expect(tableNames(h).filter((t) => t.startsWith('rule_') || t === 'odoo_known_values')).toEqual([]);
    expect(h.sqlite.prepare("select key from meta where key like 'rules%' or key like 'odoo_values%' order by key").all()).toEqual([]);
    expect(h.sqlite.pragma('foreign_key_check')).toEqual([]);
    expect(oldTablesFingerprint(h)).toEqual(oldBefore);
    const file = h.file;
    closeHandle(h);
    const old = temp.adopt(openDatabase(file, { migrate: false }));
    expect(() => runMigrations(old, migrationsUpTo(temp.newDir(), 0))).not.toThrow();
    expect(oldTablesFingerprint(old)).toEqual(oldBefore);
    expect(old.sqlite.prepare('select count(*) as n from __drizzle_migrations').get()).toEqual({ n: 1 });
    closeHandle(old);
    const again = temp.open(file); // the new build re-applies 0001: empty tables
    expect(again.sqlite.prepare('select count(*) as n from rule_product_types').get()).toEqual({ n: 0 });
  });

  it('nothing to do when 0001 is not applied', async () => {
    const h = temp.adopt(openDatabase(path.join(temp.newDir(), 'old.db'), { migrate: false }));
    runMigrations(h, migrationsUpTo(temp.newDir(), 0));
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toEqual({ status: 'not-applied' });
  });

  it('refused while the web app answers or a worker holds the lock; nothing changed', async () => {
    const h = populated(temp);
    const web = await rollbackRulesMigration(h, { isWebRunning: async () => true });
    expect(web).toEqual({ status: 'refused', reason: expect.stringMatching(/web app is running/) });
    const lock = JSON.stringify({ pid: process.pid, token: 't', heartbeatAt: 'now', heartbeatMs: Date.now() });
    h.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(lock);
    const worker = await rollbackRulesMigration(h, { isWebRunning: notRunning });
    expect(worker).toEqual({ status: 'refused', reason: expect.stringMatching(/Another worker is already running/) });
    expect(tableNames(h)).toContain('rule_product_types');
    expect(fs.existsSync(path.join(path.dirname(h.file), 'backups'))).toBe(false);
  });

  it('after the cutover: refused without --force, and with --force unless an export of the current rules version is given', async () => {
    const h = populated(temp);
    const current = Number(rulesVersion(h));
    const refused = (reason: RegExp) => ({ status: 'refused', reason: expect.stringMatching(reason) });
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning, afterCutover: true })).toEqual(refused(/only copy of the rules.*rules:export.*--force --export/s));
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning, afterCutover: true, force: true })).toEqual(refused(/no export/));
    const stale = { isWebRunning: notRunning, afterCutover: true, force: true, exportedRulesVersion: current - 1 };
    expect(await rollbackRulesMigration(h, stale)).toEqual(refused(/older than the last rule change/));
    expect(tableNames(h)).toContain('rule_product_types');
    expect(await rollbackRulesMigration(h, { ...stale, exportedRulesVersion: current })).toMatchObject({ status: 'rolled-back' });
  });

  it('refused (unless --force) when a change set came from elsewhere; upgrade sets do not count', async () => {
    const h = populated(temp);
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('t', 'app', 'upgrade')").run();
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('t', 'Vi', 'ui')").run();
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toEqual({
      status: 'refused',
      reason: expect.stringMatching(/source ui.*--force/s),
    });
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning, force: true })).toMatchObject({ status: 'rolled-back' });
  });

  it('refused when a migration this build does not know sits on top of 0001 or 0002', async () => {
    const h = populated(temp);
    h.sqlite.prepare('insert into __drizzle_migrations(hash, created_at) values (?, ?)').run('from-a-newer-build', Date.now() + 10_000);
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toEqual({
      status: 'refused',
      reason: expect.stringMatching(/not this build's 0002_rule_drafts_and_notes/),
    });
    const full = temp.open(path.join(temp.newDir(), 'full.db'));
    full.sqlite.prepare('insert into __drizzle_migrations(hash, created_at) values (?, ?)').run('from-a-newer-build', Date.now() + 10_000);
    expect(await rollbackRulesMigration(full, { isWebRunning: notRunning })).toEqual({
      status: 'refused',
      reason: expect.stringMatching(/applied after 0002_rule_drafts_and_notes/),
    });
  });
});

describe('scripts/db-rollback-rules-migration.ts (real process)', () => {
  const temp = useTempDb();
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'scripts', 'db-rollback-rules-migration.ts'), ...args], {
      // A port nothing listens on: the health probe must find no web app, whatever runs on this machine.
      env: { ...process.env, PDP_PORT: '65530', PDP_DATA_DIR: temp.newDir() },
      encoding: 'utf8',
    });

  it('since the cutover: refused (exit 1) without --force and an export of the current rules; with both, rolled back (exit 0)', () => {
    const h = populated(temp);
    const file = h.file;
    const exported = path.join(path.dirname(file), 'rules-export.json');
    fs.writeFileSync(exported, writeRuleFile(realModel(), { scope: 'full', rulesVersion: Number(rulesVersion(h)), exportedAt: '2026-12-02T10:00:00' }));
    closeHandle(h);
    expect(run('--db', file)).toMatchObject({ status: 1, stderr: expect.stringMatching(/Rollback refused: .*only copy of the rules/) });
    expect(run('--db', file, '--force')).toMatchObject({ status: 1, stderr: expect.stringMatching(/no export/) });
    expect(run('--db', file, '--force', '--export', path.join(temp.newDir(), 'missing.json')).status).toBe(2);
    const notAnExport = path.join(path.dirname(file), 'not-an-export.json');
    fs.writeFileSync(notAnExport, '{"format": "something else"}');
    expect(run('--db', file, '--force', '--export', notAnExport)).toMatchObject({ status: 1, stderr: expect.stringMatching(/not a valid full rules:export file/) });
    const first = run('--db', file, '--force', '--export', exported);
    expect([first.status, first.stdout]).toEqual([0, expect.stringMatching(/Rolled back migration 0001_rules_tables.*pre-rules-rollback.*refills the rules from rules\/rules-seed\.json/s)]);
    expect(run('--db', file).stdout).toMatch(/not applied: nothing to do/);
    expect(run('--db', path.join(temp.newDir(), 'missing.db')).status).toBe(2);
  }, 60_000);
});
