// scripts/migrate-from-python core (lib/migrate/run-migration.ts) on a small Python audit.db: counts, keys kept as in
// Python, Python types of the Odoo numbers, idempotent second run, newer reviews kept, dry run, refusals, unmapped
// rows listed with their reason, and the review sample read back through the read model.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, closeHandle } from '@/lib/db/client';
import { formatMigrationReport } from '@/lib/migrate/migration-report';
import { migrateFromPython, MigrationRefused, type MigrationReport } from '@/lib/migrate/run-migration';
import { all, one } from '../../helpers/memory-db';
import { makePythonAuditDb } from './python-audit-db';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((c) => c()));

function setup(extraSql = '') {
  const py = makePythonAuditDb(extraSql);
  cleanups.push(py.cleanup);
  return { from: py.file, to: path.join(py.dir, 'app', 'pdp-audit.db'), dir: py.dir };
}
const counts = (r: MigrationReport) => Object.fromEntries(r.tables.map((t) => [t.table, [t.source, t.inserted, t.updated, t.unchanged, t.after]]));

describe('migrate the Python audit.db', () => {
  it('copies every table keyed as in Python and reports source → target counts', () => {
    const { from, to } = setup();
    const r = migrateFromPython({ from, to, httpCache: false });
    expect(counts(r)).toMatchObject({
      products: [3, 3, 0, 0, 3], collections: [2, 2, 0, 0, 2], collection_products: [3, 3, 0, 0, 3], collection_children: [2, 2, 0, 0, 2],
      odoo_products: [1, 1, 0, 0, 1], check_results: [2, 2, 0, 0, 2], reviews: [3, 3, 0, 0, 3], image_checks: [1, 1, 0, 0, 1],
      holidays: [1, 1, 0, 0, 1], signoffs: [0, 0, 0, 0, 0], meta: [3, 2, 0, 0, 2],
    });
    expect(r.tables.find((t) => t.table === 'meta')!.skipReasons).toEqual({ 'sales metrics are not part of the new app': 1 });
    expect(r.tables.find((t) => t.table === 'collections')!.droppedColumns).toEqual(['published_at']);
    expect(r.notMigrated).toHaveProperty('sku_revenue_monthly');
    const h = openDatabase(to);
    try {
      expect(one(h, "SELECT data_types FROM odoo_products WHERE sku='LP16002'")!.data_types)
        .toBe('{"sku":"str","product_configuration":"str","retail_price":"float","original_msrp":"int","components[0].sku":"str","components[0].qty":"int"}');
      expect(one(h, "SELECT data FROM odoo_products WHERE sku='LP16002'")!.data).toContain('"retail_price": 30.0'); // Python text kept
      expect(one(h, "SELECT fingerprint, model_note FROM image_checks WHERE handle='moose'")).toEqual({ fingerprint: '0123456789abcdef', model_note: 'claude' });
      expect(one(h, "SELECT sku FROM products WHERE handle='plain'")!.sku).toBeNull(); // "" = no SKU
      expect(all(h, 'SELECT product_key FROM reviews ORDER BY product_key').map((x) => x.product_key)).toEqual(['LP16002', 'LP99999', 'plain']);
      expect(one(h, "SELECT handle FROM check_results WHERE handle='gone'")).toBeTruthy(); // copied by handle, never re-keyed
      expect(one(h, "SELECT rule_wrong FROM reviews WHERE product_key='LP16002'")!.rule_wrong).toBe(0);
    } finally {
      closeHandle(h);
    }
  });

  it('lists every row that attaches to nothing, with its reason, and reads reviews back on the right product', () => {
    const { from, to } = setup();
    const r = migrateFromPython({ from, to, httpCache: false });
    expect(r.unmapped.map((u) => `${u.table}: ${u.key}`)).toEqual([
      'reviews: LP99999 / price', 'check_results: gone', 'collection_products: xmas / gone', 'collection_children: xmas → ghost',
    ]);
    expect(r.unmapped.every((u) => u.reason.length > 10)).toBe(true);
    expect(r.skuNotes[0]).toBe('1 product(s) without SKU: their reviews and Done are keyed by handle');
    expect(r.sample).toEqual({ checked: 3, ok: 2, failures: ['LP99999 / price: no product with this key'] });
    expect(formatMigrationReport(r)).toContain('Review sample: 2/3 reviews show on the right product');
  });

  it('is idempotent: a second run inserts and updates nothing, after a backup of the target', () => {
    const { from, to } = setup();
    migrateFromPython({ from, to, httpCache: false });
    const again = migrateFromPython({ from, to, httpCache: false });
    for (const t of again.tables) expect([t.table, t.inserted, t.updated, t.after]).toEqual([t.table, 0, 0, t.before]);
    expect(again.backup?.integrity).toBe('ok');
    expect(path.dirname(again.backup!.file)).toBe(path.join(path.dirname(to), 'backups'));
  });

  it('keeps a review the new app wrote later than the Python one, updates an older one', () => {
    const { from, to } = setup();
    migrateFromPython({ from, to, httpCache: false });
    const h = openDatabase(to);
    h.sqlite.prepare("UPDATE reviews SET note='newer', updated_at='2026-12-01T09:00:00' WHERE product_key='LP16002'").run();
    h.sqlite.prepare("UPDATE reviews SET note='older', updated_at='2026-11-01T09:00:00' WHERE product_key='plain'").run();
    closeHandle(h);
    expect(() => migrateFromPython({ from, to, httpCache: false })).toThrow(MigrationRefused); // a review made in the app (decision 1)
    const r = migrateFromPython({ from, to, httpCache: false, force: true });
    expect(r.tables.find((t) => t.table === 'reviews')).toMatchObject({ keptNewer: 1, updated: 1 });
    const h2 = openDatabase(to);
    expect(all(h2, 'SELECT product_key, note FROM reviews ORDER BY product_key')).toEqual([
      { product_key: 'LP16002', note: 'newer' }, { product_key: 'LP99999', note: null }, { product_key: 'plain', note: null },
    ]);
    closeHandle(h2);
  });

  it('a dry run reports the same counts and writes nothing (no target file is created)', () => {
    const { from, to } = setup();
    const r = migrateFromPython({ from, to, dryRun: true, httpCache: false });
    expect(r.dryRun).toBe(true);
    expect(counts(r).reviews).toEqual([3, 3, 0, 0, 3]);
    expect(fs.existsSync(to)).toBe(false);
  });

  it('a failure part-way rolls the whole copy back', () => {
    const { from, to } = setup("INSERT INTO odoo_products VALUES ('BAD', NULL, NULL, 1, 'not json');");
    expect(() => migrateFromPython({ from, to, httpCache: false })).toThrow();
    const h = openDatabase(to);
    expect(one(h, 'SELECT COUNT(*) AS n FROM products')!.n).toBe(0);
    closeHandle(h);
  });

  it('refuses a missing source, the same file twice, and a file that is not a Python audit.db', () => {
    const { from, dir } = setup();
    expect(() => migrateFromPython({ from: path.join(dir, 'nope.db'), to: path.join(dir, 'x.db') })).toThrow(MigrationRefused);
    expect(() => migrateFromPython({ from, to: from })).toThrow('same file');
    const other = path.join(dir, 'other.db');
    new Database(other).exec('CREATE TABLE t (x)').close();
    expect(() => migrateFromPython({ from: other, to: path.join(dir, 'y.db'), httpCache: false })).toThrow(/not an audit.db/);
  });

  it('copies the Python HTTP cache keeping each file mtime, never overwriting', () => {
    const { from, to, dir } = setup();
    const shard = path.join(dir, 'cache', 'http', 'ab');
    fs.mkdirSync(shard, { recursive: true });
    const name = `ab${'0'.repeat(38)}.gz`;
    fs.writeFileSync(path.join(shard, name), 'x');
    fs.writeFileSync(path.join(shard, 'notes.txt'), 'x');
    const old = new Date('2026-11-01T10:00:00Z');
    fs.utimesSync(path.join(shard, name), old, old);
    const r = migrateFromPython({ from, to });
    expect(r.httpCache).toMatchObject({ copied: 1, existing: 0, ignored: 1 });
    const copied = path.join(path.dirname(to), 'cache', 'http', 'ab', name);
    expect(fs.statSync(copied).mtime.toISOString()).toBe(old.toISOString());
    expect(migrateFromPython({ from, to }).httpCache).toMatchObject({ copied: 0, existing: 1 });
  });
});
