// Fixtures for the migration 0001 tests: a migrations folder cut after a given migration (an older build), rows in
// the tables that existed before 0001, and a fingerprint of those tables (row count + content hash) to prove that
// applying or rolling back 0001 leaves them byte for byte.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import { getMigrationsDir } from '@/lib/db/paths';

/** The tables of 0000_init. */
export const OLD_TABLES = [
  'check_results', 'collection_children', 'collection_products', 'collections', 'holidays', 'image_checks', 'jobs', 'meta',
  'odoo_imports', 'odoo_products', 'products', 'reviews', 'signoffs',
] as const;

/** Meta keys that belong to 0001 (and the worker lock a rollback takes); left out of the `meta` fingerprint. */
const NEW_META_KEYS = ['rules_version', 'rules_import_fingerprint', 'rules_import_error', 'odoo_values_baseline_at', 'odoo_values_for', 'worker_lock'];

/** Copy of this build's migrations keeping only entries 0..lastIdx: what an older build bundles. */
export function migrationsUpTo(root: string, lastIdx: number): string {
  const dir = path.join(root, `migrations-upto-${lastIdx}`);
  fs.cpSync(getMigrationsDir(), dir, { recursive: true });
  const journalFile = path.join(dir, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalFile, 'utf8')) as { entries: { idx: number; tag: string }[] };
  for (const e of journal.entries.filter((x) => x.idx > lastIdx)) fs.rmSync(path.join(dir, `${e.tag}.sql`));
  journal.entries = journal.entries.filter((x) => x.idx <= lastIdx);
  fs.writeFileSync(journalFile, JSON.stringify(journal));
  return dir;
}

export function seedOldTables(h: DbHandle): void {
  h.sqlite.exec(`
    INSERT INTO meta(key, value) VALUES ('catalog_refreshed_at', '2026-11-30T10:00:00'), ('odoo_source', 'Products (x).xlsx');
    INSERT INTO collections(handle, title, on_site) VALUES ('xmas', 'Christmas', 1);
    INSERT INTO products(handle, sku, title, price, tags) VALUES ('moose', 'LP16002', 'Moose Pop-Up Card', 13.0, '["a"]'), ('tree', NULL, 'Tree', 15.5, '[]');
    INSERT INTO collection_products(collection, handle, position) VALUES ('xmas', 'moose', 1);
    INSERT INTO odoo_products(sku, configuration, data, data_types) VALUES ('LP16002', 'Lovepop Card', '{"retail_price":13.0}', '{"retail_price":"float"}');
    INSERT INTO check_results(handle, check_item, status, reason) VALUES ('moose', 'price', 'PASS', 'ok'), ('moose', 'title', 'FAIL', 'x');
    INSERT INTO reviews(product_key, check_item, review_status, note, updated_at) VALUES ('LP16002', 'title', 'OK', 'Vi đã xem', '2026-11-30T11:00:00');
    INSERT INTO signoffs(sku, done_at, fingerprint_hash) VALUES ('LP16002', '2026-11-30T12:00:00', 'abc');
    INSERT INTO jobs(type, status, created_at) VALUES ('scan', 'done', '2026-11-30T09:00:00');
    INSERT INTO holidays(occasion, name, year, start_date, end_date, source) VALUES ('Easter', 'Easter Sunday', 2027, '2027-03-28', '2027-03-28', 'nager');`);
}

/** `table → [rows, sha256 of every row]` for the 0000 tables (meta without the 0001 keys). */
export function oldTablesFingerprint(h: DbHandle): Record<string, [number, string]> {
  const out: Record<string, [number, string]> = {};
  for (const t of OLD_TABLES) {
    const where = t === 'meta' ? ` where key not in (${NEW_META_KEYS.map(() => '?').join(', ')})` : '';
    const rows = h.sqlite.prepare(`select * from "${t}"${where} order by rowid`).all(...(t === 'meta' ? NEW_META_KEYS : []));
    out[t] = [rows.length, createHash('sha256').update(JSON.stringify(rows)).digest('hex')];
  }
  return out;
}

export const tableNames = (h: DbHandle): string[] =>
  (h.sqlite.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name").all() as { name: string }[]).map((r) => r.name);
