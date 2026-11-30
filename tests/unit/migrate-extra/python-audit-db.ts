// A small audit.db with the Python tool's schema (audit/db.py, including the columns added in place and the extra
// tables of later builds) for the migration tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

export const PY_SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE collections (handle TEXT PRIMARY KEY, shopify_id INTEGER, title TEXT, reported_count INTEGER, product_count INTEGER,
  shopify_updated_at TEXT, listed_at TEXT, last_scanned_at TEXT, constructor_id TEXT, grid_count INTEGER, shopify_count INTEGER,
  grid_error TEXT, members_refreshed_at TEXT, published_at TEXT, on_site INTEGER);
CREATE TABLE collection_products (collection TEXT NOT NULL, handle TEXT NOT NULL, position INTEGER NOT NULL, source TEXT,
  PRIMARY KEY (collection, handle));
CREATE TABLE products (handle TEXT PRIMARY KEY, shopify_id INTEGER, sku TEXT, title TEXT, price REAL, compare_at_price REAL,
  available INTEGER, variant_count INTEGER, product_type TEXT, tags TEXT, description_html TEXT, description_text TEXT,
  cover_text TEXT, inside_text TEXT, image_urls TEXT, shopify_updated_at TEXT, json_fetched_at TEXT, last_seen_at TEXT,
  flash_sale INTEGER, flash_sale_metafield TEXT, metafields TEXT, html_fetched_at TEXT, html_error TEXT, personalize INTEGER);
CREATE TABLE odoo_products (sku TEXT PRIMARY KEY, configuration TEXT, product_type TEXT, active_online INTEGER, data TEXT NOT NULL);
CREATE TABLE check_results (handle TEXT NOT NULL, check_item TEXT NOT NULL, site_value TEXT, rule_text TEXT, status TEXT NOT NULL,
  reason TEXT, basis TEXT, detail TEXT, checked_at TEXT, PRIMARY KEY (handle, check_item));
CREATE TABLE reviews (product_key TEXT NOT NULL, check_item TEXT NOT NULL, review_status TEXT, note TEXT, status_at_review TEXT,
  updated_at TEXT, PRIMARY KEY (product_key, check_item));
CREATE TABLE image_checks (handle TEXT PRIMARY KEY, result TEXT, checked_at TEXT, model_note TEXT);
CREATE TABLE collection_children (parent TEXT NOT NULL, child TEXT NOT NULL, position INTEGER NOT NULL, label TEXT,
  source TEXT NOT NULL, refreshed_at TEXT, PRIMARY KEY (parent, child));
CREATE TABLE signoffs (sku TEXT PRIMARY KEY, done_at TEXT, note TEXT, fingerprint_hash TEXT, snapshot TEXT, reopened_at TEXT,
  reopen_diff TEXT);
CREATE TABLE holidays (occasion TEXT NOT NULL, name TEXT NOT NULL, year INTEGER NOT NULL, start_date TEXT NOT NULL,
  end_date TEXT NOT NULL, source TEXT NOT NULL, fetched_at TEXT, PRIMARY KEY (occasion, name, year, start_date, source));
CREATE TABLE sku_revenue_monthly (sku TEXT NOT NULL, month TEXT NOT NULL, revenue REAL NOT NULL, units INTEGER, PRIMARY KEY (sku, month));`;

const SEED = `
INSERT INTO meta VALUES ('catalog_refreshed_at', '2026-11-17T14:21:17'), ('metrics_source', 'Lovepop Data'), ('odoo_source', 'x.xlsx');
INSERT INTO collections(handle, title, last_scanned_at, published_at, on_site) VALUES ('xmas', 'Christmas', '2026-11-12T10:00:00', 'p', 1),
  ('funny', 'Funny', NULL, NULL, 1);
INSERT INTO collection_children VALUES ('xmas', 'funny', 0, 'Funny', 'page', '2026-11-12T10:00:00'), ('xmas', 'ghost', 1, 'Ghost', 'page', NULL);
INSERT INTO products(handle, sku, title, price, available, variant_count, tags, image_urls, flash_sale, description_text)
  VALUES ('moose', 'LP16002', 'Moose', 30.0, 1, 1, '[]', '["https://cdn/x/m1.jpg"]', 0, 'A card'),
         ('tree', 'LP16003', 'Tree', 13.0, 1, 1, '[]', '[]', NULL, NULL),
         ('plain', '', 'No SKU', 9.0, 1, 1, '[]', '[]', NULL, NULL);
INSERT INTO collection_products VALUES ('xmas', 'moose', 0, 'both'), ('xmas', 'tree', 1, 'grid_only'), ('xmas', 'gone', 2, 'both');
INSERT INTO odoo_products VALUES ('LP16002', 'Plushpop Card', NULL, 1,
  '{"sku": "LP16002", "product_configuration": "Plushpop Card", "retail_price": 30.0, "original_msrp": 19, "components": [{"sku": "PD1", "qty": 1}]}');
INSERT INTO check_results VALUES ('moose', 'price', '$30', 'rule', 'FAIL', 'Expected $19', '["License: none"]', '{}', '2026-11-12T10:00:00'),
  ('gone', 'price', '', '', 'PASS', '', '[]', '{}', '2026-11-12T10:00:00');
INSERT INTO reviews VALUES ('LP16002', 'price', 'NEEDS_FIX', 'ask Vi', 'FAIL', '2026-11-12T11:00:00'),
  ('plain', 'name_spelling', 'OK', NULL, 'MANUAL', '2026-11-12T11:00:00'), ('LP99999', 'price', 'OK', NULL, 'PASS', '2026-11-12T11:00:00');
INSERT INTO image_checks VALUES ('moose', '{"status": "PASS", "summary": "ok", "fingerprint": "0123456789abcdef"}', '2026-11-20T10:00:00', 'claude');
INSERT INTO holidays VALUES ('Christmas', 'Christmas Day', 2026, '2026-12-25', '2026-12-25', 'rule', NULL);
INSERT INTO sku_revenue_monthly VALUES ('LP16002', '2026-10', 100.0, 3);`;

/** A seeded Python audit.db in a fresh temp folder; returns [file, cleanup]. */
export function makePythonAuditDb(extraSql = ''): { file: string; dir: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-pydb-'));
  const file = path.join(dir, 'audit.db');
  const db = new Database(file);
  db.exec(PY_SCHEMA + SEED + extraSql);
  db.close();
  return { file, dir, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
