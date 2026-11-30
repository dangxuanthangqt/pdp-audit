// lib/migrate/python-db-reader.ts on a small database with the Python tool's schema (audit/db.py): rows become
// `data._product_dict` records, the file is opened read-only. The full golden snapshot is covered by tests/parity.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, expect, it } from 'vitest';
import { openPythonDb, pythonTypesOfJson, readCatalog, readMeta, readOdooRecords } from '@/lib/migrate/python-db-reader';

const PY_SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE products (handle TEXT PRIMARY KEY, shopify_id INTEGER, sku TEXT, title TEXT, price REAL, compare_at_price REAL,
  available INTEGER, variant_count INTEGER, product_type TEXT, tags TEXT, description_html TEXT, description_text TEXT,
  cover_text TEXT, inside_text TEXT, image_urls TEXT, shopify_updated_at TEXT, json_fetched_at TEXT, last_seen_at TEXT,
  flash_sale INTEGER, flash_sale_metafield TEXT, metafields TEXT, html_fetched_at TEXT, html_error TEXT, personalize INTEGER);
CREATE TABLE odoo_products (sku TEXT PRIMARY KEY, configuration TEXT, product_type TEXT, active_online INTEGER, data TEXT NOT NULL);`;

let dir: string | undefined;
afterEach(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

function makeDb(): string {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pydb-'));
  const file = path.join(dir, 'audit.db');
  const db = new Database(file);
  db.exec(PY_SCHEMA);
  db.prepare("INSERT INTO meta VALUES('catalog_refreshed_at', '2026-11-17T14:21:17')").run();
  const ins = db.prepare('INSERT INTO products(handle, sku, title, price, variant_count, tags, image_urls, metafields, flash_sale, available, ' +
    'last_seen_at, personalize) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  ins.run('b-card', 'LP2', 'B Card', 13.0, 1, '["x"]', '[]', '{"license_property": "Star Wars"}', 1, 1, '2026-11-17T14:21:17', null);
  ins.run('a-card', null, 'A Card', 19.5, 1, null, null, null, null, 0, null, 0);
  ins.run('c-card', 'LP404', 'C Card', null, 2, '', '', '', 0, null, '2026-11-01T00:00:00', 1);
  db.prepare('INSERT INTO odoo_products(sku, data) VALUES(?, ?)').run('LP2', '{"sku": "LP2", "retail_price": 13.0, "unit_count": 1, ' +
    '"components": [{"sku": "PD1", "qty": 1}], "tags": null, "occasion": "Birthday"}');
  db.close();
  return file;
}

it('reads products in handle order as _product_dict records joined with Odoo by SKU', () => {
  const db = openPythonDb(makeDb());
  try {
    const { products, input } = readCatalog(db);
    expect(products.map((p) => p.handle)).toEqual(['a-card', 'b-card', 'c-card']);
    const [a, b, c] = products;
    expect([a!.odoo, b!.odoo?.sku, c!.odoo]).toEqual([null, 'LP2', null]); // no SKU / SKU not in the export → no Odoo record
    expect([a!.tags, a!.image_urls, a!.metafields, c!.tags, c!.metafields]).toEqual([[], [], {}, [], {}]);
    expect(b!.metafields).toEqual({ license_property: 'Star Wars' });
    expect([a!.flash_sale, b!.flash_sale, c!.flash_sale, a!.available, b!.personalize, c!.personalize]).toEqual([null, true, false, false, null, true]);
    expect([a!.price, c!.price, c!.variant_count]).toEqual([19.5, null, 2]);
    expect(input.catalogRefreshedAt).toBe('2026-11-17T14:21:17');
    expect([...input.odoo.keys()]).toEqual(['LP2']);
    expect(readMeta(db, 'missing')).toBeNull();
  } finally {
    db.close();
  }
});

it('recovers the Python int/float types of the Odoo JSON', () => {
  const db = openPythonDb(makeDb());
  try {
    expect(readOdooRecords(db, { withTypes: true }).types.get('LP2')).toEqual({
      sku: 'str', retail_price: 'float', unit_count: 'int', 'components[0].sku': 'str', 'components[0].qty': 'int', tags: 'None', occasion: 'str',
    });
  } finally {
    db.close();
  }
  expect(pythonTypesOfJson('{"a": [1.5, 2, 1e+16], "b": ["x", "y"], "c": [], "d": {"e": true}}'))
    .toEqual({ 'a[0]': 'float', 'a[1]': 'int', 'a[2]': 'float', 'b[]': 'str', 'd.e': 'bool' });
});

it('opens read-only and refuses a missing file', () => {
  const db = openPythonDb(makeDb());
  try {
    expect(() => db.prepare("UPDATE meta SET value='x'").run()).toThrow(/readonly/i);
  } finally {
    db.close();
  }
  expect(() => openPythonDb(path.join(os.tmpdir(), 'no-such-dir-pdp', 'audit.db'))).toThrow();
});

it('reads the Odoo records in file (insertion) order, not in SKU or index order', () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pydb-'));
  const file = path.join(dir, 'audit.db');
  const db = new Database(file);
  db.exec(PY_SCHEMA);
  const ins = db.prepare('INSERT INTO odoo_products(sku, data) VALUES(?, ?)');
  for (const sku of ['ZZ9', 'AA1', 'MM5', 'BB2']) ins.run(sku, JSON.stringify({ sku }));
  db.close();
  const py = openPythonDb(file);
  expect([...readOdooRecords(py).records.keys()]).toEqual(['ZZ9', 'AA1', 'MM5', 'BB2']);
  py.close();
});
