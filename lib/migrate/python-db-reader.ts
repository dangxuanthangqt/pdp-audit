// Read-only access to the Python tool's `audit.db` (schema of lovepop-pdp-audit `audit/db.py`). Rows become the
// TS records exactly as Python `data._product_dict` builds its dicts: every `products` column, the JSON columns
// decoded (`[]` / `{}` when empty), joined with the Odoo record of the SKU. Used by the parity harness (phase 04)
// and by the migration (phase 06), and by compare:python. Opened through a private read-only copy
// (python-db-private-copy.ts): nothing in the Python folder is ever created or changed.

import type Database from 'better-sqlite3';
import type { CatalogInput } from '@/lib/checks/context';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { ProductRecord } from '@/lib/domain/product';
import { odooForSku } from '@/lib/matching/join-site-odoo';
import type { PythonTypeName, PythonTypes } from '@/lib/py-compat/py-types';
import { openPrivateCopy } from './python-db-private-copy';

export type PythonDb = Database.Database;

/** Read-only connection to a private copy of the Python audit.db (+ its -wal); close() deletes the copy. */
export const openPythonDb = (file: string): PythonDb => openPrivateCopy(file);

/** `db.get_meta`. */
export function readMeta(db: PythonDb, key: string): string | null {
  const row = db.prepare('SELECT value FROM meta WHERE key=?').get(key) as { value: string | null } | undefined;
  return row?.value ?? null;
}

/** Python type of every scalar leaf of a `json.dumps` text, in the `python_types` path convention
 * (scripts/python/README.md): a number written with "." or an exponent was a Python float. */
export function pythonTypesOfJson(text: string): PythonTypes {
  const out: Record<string, PythonTypeName> = {};
  const walk = (v: unknown, at: string): void => {
    if (v instanceof FloatMark) out[at] = 'float';
    else if (typeof v === 'number') out[at] = 'int';
    else if (typeof v === 'string') out[at] = 'str';
    else if (typeof v === 'boolean') out[at] = 'bool';
    else if (v === null) out[at] = 'None';
    else if (Array.isArray(v)) {
      if (v.length && v.every((x) => typeof x === 'string')) out[`${at}[]`] = 'str';
      else v.forEach((x, i) => walk(x, `${at}[${i}]`));
    } else for (const [k, x] of Object.entries(v as object)) walk(x, at ? `${at}.${k}` : k);
  };
  walk(JSON.parse(text, (_k, v, ctx?: { source?: string }) => (typeof v === 'number' && /[.eE]/.test(ctx?.source ?? '') ? new FloatMark() : v)), '');
  return out;
}
class FloatMark {}

export interface OdooRecords {
  /** By SKU in file order: `ORDER BY rowid` is the insertion order, i.e. the order of the rows in the Odoo export. */
  records: Map<string, OdooProduct>;
  /** Python int/float of the numeric fields, per SKU (what phase 06 stores as odoo_products.data_types). */
  types: Map<string, PythonTypes>;
}

export function readOdooRecords(db: PythonDb, opts: { withTypes?: boolean } = {}): OdooRecords {
  const records = new Map<string, OdooProduct>();
  const types = new Map<string, PythonTypes>();
  for (const r of db.prepare('SELECT sku, data FROM odoo_products ORDER BY rowid').iterate() as Iterable<{ sku: string; data: string }>) {
    records.set(r.sku, JSON.parse(r.data) as OdooProduct);
    if (opts.withTypes) types.set(r.sku, pythonTypesOfJson(r.data));
  }
  return { records, types };
}

/** A `products` row as SQLite returns it, or the same dict with the JSON columns already decoded (fixtures). */
export type PythonProductRow = Record<string, unknown> & { handle: string };

function decoded<T>(v: unknown, empty: T): T {
  if (v === null || v === undefined || v === '') return empty;
  return (typeof v === 'string' ? JSON.parse(v) : v) as T;
}
const flag = (v: unknown): boolean | null => (v === null || v === undefined ? null : Boolean(v));
const text = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** `data._product_dict` for one row (`odoo` = the record of its SKU, null without SKU or when not in the export). */
export function toProductRecord(row: PythonProductRow, odoo: ReadonlyMap<string, OdooProduct>): ProductRecord {
  const sku = text(row.sku);
  return {
    handle: row.handle, shopify_id: num(row.shopify_id), sku, title: text(row.title), price: num(row.price),
    compare_at_price: num(row.compare_at_price), available: flag(row.available), variant_count: num(row.variant_count),
    product_type: text(row.product_type), tags: decoded(row.tags, []), description_html: text(row.description_html),
    description_text: text(row.description_text), cover_text: text(row.cover_text), inside_text: text(row.inside_text),
    image_urls: decoded(row.image_urls, []), shopify_updated_at: text(row.shopify_updated_at),
    json_fetched_at: text(row.json_fetched_at), last_seen_at: text(row.last_seen_at), flash_sale: flag(row.flash_sale),
    flash_sale_metafield: text(row.flash_sale_metafield), metafields: decoded(row.metafields, {}),
    personalize: flag(row.personalize), html_fetched_at: text(row.html_fetched_at), html_error: text(row.html_error),
    odoo: odooForSku(sku, odoo),
  };
}

/** Every product, in handle order (the golden exporter's `SELECT * FROM products ORDER BY handle`). */
export function readProducts(db: PythonDb, odoo: ReadonlyMap<string, OdooProduct>): ProductRecord[] {
  return (db.prepare('SELECT * FROM products ORDER BY handle').all() as PythonProductRow[]).map((r) => toProductRecord(r, odoo));
}

/** Everything the checkers need from the database: Odoo records, products, catalog refresh time. */
export function readCatalog(db: PythonDb): { products: ProductRecord[]; input: CatalogInput } {
  const { records } = readOdooRecords(db);
  const products = readProducts(db, records);
  return { products, input: { odoo: records, products, catalogRefreshedAt: readMeta(db, 'catalog_refreshed_at') } };
}
