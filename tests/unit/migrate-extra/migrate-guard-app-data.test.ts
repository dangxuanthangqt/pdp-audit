// User decision 1 (docs/decisions/python-deviations.md): migrate-python refuses to write into a database that already
// holds data the new app wrote (jobs it ran, reviews or sign-offs made in it) unless --force; it always backs up before
// writing; reviews and sign-offs keep the newer row with target-wins ties; meta never moves a freshness stamp backwards.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { formatMigrationReport } from '@/lib/migrate/migration-report';
import { migrateFromPython, MigrationRefused } from '@/lib/migrate/run-migration';
import { all, one } from '../../helpers/memory-db';
import { makePythonAuditDb } from './python-audit-db';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((c) => c()));

function migrated(extraSql = '') {
  const py = makePythonAuditDb(extraSql);
  cleanups.push(py.cleanup);
  const to = path.join(py.dir, 'app', 'pdp-audit.db');
  migrateFromPython({ from: py.file, to, httpCache: false });
  return { from: py.file, to };
}
const onTarget = (to: string, sql: string) => {
  const h = openDatabase(to);
  try {
    h.sqlite.exec(sql);
  } finally {
    closeHandle(h);
  }
};
const read = <T>(to: string, fn: (h: ReturnType<typeof openDatabase>) => T): T => {
  const h = openDatabase(to);
  try {
    return fn(h);
  } finally {
    closeHandle(h);
  }
};
const backups = (to: string) => (fs.existsSync(path.join(path.dirname(to), 'backups')) ? fs.readdirSync(path.join(path.dirname(to), 'backups')) : []);
const APP_SCAN = "INSERT INTO jobs(type, status, created_at) VALUES ('scan', 'done', '2026-12-01T09:00:00'); " +
  "UPDATE check_results SET status = 'PASS', reason = 'app scan', checked_at = '2026-12-01T09:00:00' WHERE handle = 'moose';";

describe('migrate-python over data the new app wrote', () => {
  it('refuses after the app ran a job, names why and how to override, writes nothing', () => {
    const { from, to } = migrated();
    onTarget(to, APP_SCAN);
    const before = backups(to).length;
    expect(() => migrateFromPython({ from, to, httpCache: false })).toThrow(MigrationRefused);
    expect(() => migrateFromPython({ from, to, httpCache: false })).toThrow(/1 job\(s\) run by the new app.*--force/s);
    expect(read(to, (h) => one(h, "SELECT reason FROM check_results WHERE handle = 'moose'"))).toEqual({ reason: 'app scan' });
    expect(backups(to).length).toBe(before);
  });

  it('counts reviews and sign-offs made in the app: newer, absent from Python, or flagged "rule wrong"', () => {
    for (const sql of [
      "UPDATE reviews SET note = 'app', updated_at = '2026-12-01T09:00:00' WHERE product_key = 'LP16002'",
      "INSERT INTO reviews(product_key, check_item, review_status, updated_at) VALUES ('LP16003', 'price', 'OK', '2026-11-01T09:00:00')",
      "UPDATE reviews SET rule_wrong = 1 WHERE product_key = 'plain'",
      "INSERT INTO signoffs(sku, done_at) VALUES ('LP16003', '2026-12-01T09:00:00')",
    ]) {
      const { from, to } = migrated();
      onTarget(to, sql);
      expect(() => migrateFromPython({ from, to, httpCache: false }), sql).toThrow(/made in the new app.*--force/s);
    }
  });

  it('a rerun over migrated data only (Python moved on) needs no --force', () => {
    const { from, to } = migrated();
    const py = new Database(from);
    py.exec("UPDATE reviews SET note = 'newer in Python', updated_at = '2026-12-02T09:00:00' WHERE product_key = 'LP16002'");
    py.close();
    const r = migrateFromPython({ from, to, httpCache: false });
    expect(r.appData).toEqual([]);
    expect(read(to, (h) => one(h, "SELECT note FROM reviews WHERE product_key = 'LP16002'"))).toEqual({ note: 'newer in Python' });
  });

  it('--force backs up first, migrates, keeps the newer human rows and target-wins ties', () => {
    const { from, to } = migrated();
    onTarget(to, `${APP_SCAN}
      UPDATE reviews SET note = 'app later', updated_at = '2026-12-01T09:00:00' WHERE product_key = 'LP16002';
      UPDATE reviews SET note = 'same time, app text' WHERE product_key = 'plain';`);
    const r = migrateFromPython({ from, to, httpCache: false, force: true });
    expect(r.backup?.integrity).toBe('ok');
    expect(r.appData.join('\n')).toMatch(/1 job/);
    expect(r.tables.find((t) => t.table === 'reviews')).toMatchObject({ keptNewer: 2 });
    expect(read(to, (h) => all(h, 'SELECT product_key, note FROM reviews ORDER BY product_key'))).toEqual([
      { product_key: 'LP16002', note: 'app later' }, { product_key: 'LP99999', note: null }, { product_key: 'plain', note: 'same time, app text' },
    ]);
    expect(read(to, (h) => one(h, "SELECT reason FROM check_results WHERE handle = 'moose'"))).toEqual({ reason: 'Expected $19' }); // --force: Python's
    expect(formatMigrationReport(r)).toContain('--force');
  });

  it('--force: a Python image result that replaces the app\'s clears the prompt version and feedback that belonged to it', () => {
    const { from, to } = migrated();
    const stamp = "UPDATE image_checks SET prompt_version = 'v-app', feedback = '{\"verdict\":\"wrong\"}'";
    onTarget(to, `${stamp}, result = '{"status":"FAIL"}', checked_at = '2026-12-01T09:00:00' WHERE handle = 'moose'`);
    migrateFromPython({ from, to, httpCache: false, force: true });
    expect(read(to, (h) => one(h, "SELECT checked_at, prompt_version, feedback FROM image_checks WHERE handle = 'moose'")))
      .toEqual({ checked_at: '2026-11-20T10:00:00', prompt_version: null, feedback: null });
  });

  it('a rerun that leaves the image result as it is keeps its prompt version and feedback', () => {
    const { from, to } = migrated();
    onTarget(to, "UPDATE image_checks SET prompt_version = 'v-app', feedback = '{\"verdict\":\"right\"}' WHERE handle = 'moose'");
    migrateFromPython({ from, to, httpCache: false });
    expect(read(to, (h) => one(h, "SELECT prompt_version, feedback FROM image_checks WHERE handle = 'moose'")))
      .toEqual({ prompt_version: 'v-app', feedback: '{"verdict":"right"}' });
  });

  it('meta: a freshness stamp and its group never go back; an older target group is updated', () => {
    const { from, to } = migrated("INSERT INTO meta VALUES ('holidays_fetched_at', '2026-11-27T09:00:00'), ('holidays_errors', '[]'), ('catalog_count', '8256');");
    onTarget(to, `UPDATE meta SET value = '2026-12-01T08:00:00' WHERE key = 'catalog_refreshed_at';
      UPDATE meta SET value = '9000' WHERE key = 'catalog_count';
      UPDATE meta SET value = '2026-11-01T09:00:00' WHERE key = 'holidays_fetched_at';
      UPDATE meta SET value = '["Google 2026: HTTP 500"]' WHERE key = 'holidays_errors';`);
    migrateFromPython({ from, to, httpCache: false });
    const meta = read(to, (h) => Object.fromEntries(all(h, 'SELECT key, value FROM meta').map((m) => [m.key, m.value])));
    expect(meta).toMatchObject({ catalog_refreshed_at: '2026-12-01T08:00:00', catalog_count: '9000', holidays_fetched_at: '2026-11-27T09:00:00', holidays_errors: '[]' });
  });

  it('a dry run lists the app data and is not refused (it writes nothing)', () => {
    const { from, to } = migrated();
    onTarget(to, APP_SCAN);
    const r = migrateFromPython({ from, to, httpCache: false, dryRun: true });
    expect(r.appData).toEqual(['1 job(s) run by the new app (scans, checks, catalog / Odoo loads)']);
    expect(formatMigrationReport(r)).toMatch(/new app.*refused unless --force/s);
    expect(read(to, (h) => one(h, "SELECT reason FROM check_results WHERE handle = 'moose'"))).toEqual({ reason: 'app scan' });
  });
});
