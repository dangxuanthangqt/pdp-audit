// What the migration copies from the Python audit.db, table by table. Keys stay as Python's (decision 30/11):
// products / check_results / image_checks / collection_products by handle, reviews by product_key, signoffs by
// product key in `sku`; nothing is re-keyed. Text columns (JSON lists, Python json.dumps text, timestamps) are copied
// byte for byte, so fingerprints and "changed since" comparisons keep working. Not copied: sku_revenue_monthly,
// meta `metrics_*`, and source columns the new schema does not have (reported).

import type Database from 'better-sqlite3';
import { isPyType } from '@/lib/db/schema/odoo';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { contentFingerprint } from '@/lib/image-check/fingerprint';
import { pythonTypesOfJson, toProductRecord, type PythonProductRow } from './python-db-reader';

export type Row = Record<string, unknown>;

/** How a conflict with an existing target row is resolved (the migration may run again on the same target). */
export type ConflictPolicy =
  | { kind: 'source-wins' }
  /** Human decisions: keep the target row unless the source row was written later (`column` as text; a tie keeps the target). */
  | { kind: 'newer-wins'; column: string }
  /**
   * meta: a key belongs to the freshness group of a timestamp key (`stampOf`); the whole group keeps the target's values
   * unless the source's stamp is later, so a stamp (and what it dates) never moves backwards. Other keys: source wins.
   */
  | { kind: 'meta-freshness'; stampOf: Readonly<Record<string, string>> };

export interface TableSpec {
  table: string;
  /** Primary key columns (same names in source and target). */
  key: readonly string[];
  /** Target columns that come from the source column of the same name (NULL when the source lacks it). */
  columns: readonly string[];
  /** Target columns computed from the source row (and, where needed, other rows of the source database). */
  computed?: Readonly<Record<string, (row: Row, src: Database.Database) => unknown>>;
  /** Source rows to leave out (counted as skipped, with the reason). */
  skip?: (row: Row) => string | null;
  conflict: ConflictPolicy;
  /** Target-only columns set to NULL when an existing row is overwritten (they described the row that is gone). */
  clearOnOverwrite?: readonly string[];
}

const SOURCE_WINS: ConflictPolicy = { kind: 'source-wins' };

/** `odoo_products.data_types` from the raw JSON text (before JSON.parse loses 19.0 vs 19). Refuses unknown types. */
export function dataTypesOf(row: Row): string {
  const text = typeof row.data === 'string' ? row.data : '';
  const types = pythonTypesOfJson(text);
  for (const [path, t] of Object.entries(types)) {
    if (!isPyType(t)) throw new Error(`odoo_products ${String(row.sku)}: unknown Python type "${t}" at "${path}"`);
  }
  return JSON.stringify(types);
}

/** The fingerprint Python keeps inside the image-check result JSON (null when absent or unreadable). */
function fingerprintInResult(row: Row): string | null {
  if (typeof row.result !== 'string' || !row.result) return null;
  try {
    const fp = (JSON.parse(row.result) as { fingerprint?: unknown }).fingerprint;
    return typeof fp === 'string' && fp ? fp : null;
  } catch {
    return null;
  }
}

/**
 * `image_checks.fingerprint` (a column Python does not have): the fingerprint the result was checked against, kept
 * inside Python's result JSON, so a result already out of date in Python stays out of date. A result without one
 * (older than fingerprints) gets the fingerprint of the product as migrated (lib/image-check/fingerprint.ts), so a
 * later content change marks it stale; null when the product row is gone.
 */
export function imageFingerprintOf(row: Row, src: Database.Database): string | null {
  const recorded = fingerprintInResult(row);
  if (recorded !== null) return recorded;
  const p = src.prepare('SELECT * FROM products WHERE handle=?').get(row.handle) as PythonProductRow | undefined;
  if (!p) return null;
  const sku = typeof p.sku === 'string' ? p.sku : null;
  const odoo = sku ? (src.prepare('SELECT data FROM odoo_products WHERE sku=?').get(sku) as { data: string } | undefined) : undefined;
  const records = new Map<string, OdooProduct>(sku && odoo ? [[sku, JSON.parse(odoo.data) as OdooProduct]] : []);
  return contentFingerprint(toProductRecord(p, records));
}

/** meta key -> the timestamp key that dates it (user decision 1: freshness never goes backwards). */
export const META_FRESHNESS: Readonly<Record<string, string>> = {
  catalog_refreshed_at: 'catalog_refreshed_at', catalog_count: 'catalog_refreshed_at',
  collections_refreshed_at: 'collections_refreshed_at',
  odoo_loaded_at: 'odoo_loaded_at', odoo_source: 'odoo_loaded_at', odoo_source_date: 'odoo_loaded_at', odoo_warnings: 'odoo_loaded_at',
  holidays_fetched_at: 'holidays_fetched_at', holidays_errors: 'holidays_fetched_at',
  site_links_refreshed_at: 'site_links_refreshed_at', site_links_error: 'site_links_refreshed_at',
};

export const TABLES: readonly TableSpec[] = [
  { table: 'meta', key: ['key'], columns: ['key', 'value'], conflict: { kind: 'meta-freshness', stampOf: META_FRESHNESS },
    skip: (r) => (String(r.key).startsWith('metrics_') ? 'sales metrics are not part of the new app' : null) },
  { table: 'collections', key: ['handle'], conflict: SOURCE_WINS, columns: [
    'handle', 'title', 'shopify_id', 'reported_count', 'product_count', 'constructor_id', 'grid_count', 'shopify_count',
    'grid_error', 'on_site', 'listed_at', 'members_refreshed_at', 'last_scanned_at', 'shopify_updated_at'] },
  { table: 'products', key: ['handle'], conflict: SOURCE_WINS, columns: [
    'handle', 'sku', 'shopify_id', 'title', 'price', 'compare_at_price', 'available', 'variant_count', 'product_type', 'tags',
    'description_html', 'description_text', 'cover_text', 'inside_text', 'image_urls', 'shopify_updated_at', 'json_fetched_at',
    'last_seen_at', 'flash_sale', 'flash_sale_metafield', 'metafields', 'personalize', 'html_fetched_at', 'html_error'],
    computed: { sku: (r) => (r.sku === '' ? null : r.sku) } }, // "" is "no SKU" (product key falls back to the handle either way)
  { table: 'collection_products', key: ['collection', 'handle'], columns: ['collection', 'handle', 'position', 'source'], conflict: SOURCE_WINS },
  { table: 'collection_children', key: ['parent', 'child'], columns: ['parent', 'child', 'position', 'label', 'source', 'refreshed_at'], conflict: SOURCE_WINS },
  { table: 'odoo_products', key: ['sku'], columns: ['sku', 'configuration', 'product_type', 'active_online', 'data'],
    computed: { data_types: dataTypesOf }, conflict: SOURCE_WINS },
  { table: 'check_results', key: ['handle', 'check_item'], conflict: SOURCE_WINS, columns: [
    'handle', 'check_item', 'site_value', 'rule_text', 'status', 'reason', 'basis', 'detail', 'checked_at'] },
  { table: 'image_checks', key: ['handle'], columns: ['handle', 'result', 'checked_at', 'model_note'],
    computed: { fingerprint: imageFingerprintOf }, conflict: SOURCE_WINS,
    // prompt_version and feedback belong to the result the app imported; once Python's result replaces it they are wrong
    clearOnOverwrite: ['prompt_version', 'feedback'] },
  { table: 'reviews', key: ['product_key', 'check_item'], conflict: { kind: 'newer-wins', column: 'updated_at' },
    columns: ['product_key', 'check_item', 'review_status', 'note', 'status_at_review', 'updated_at'] },
  { table: 'signoffs', key: ['sku'], conflict: { kind: 'newer-wins', column: 'done_at' },
    columns: ['sku', 'done_at', 'note', 'fingerprint_hash', 'snapshot', 'reopened_at', 'reopen_diff'] },
  { table: 'holidays', key: ['occasion', 'name', 'year', 'start_date', 'source'], conflict: SOURCE_WINS,
    columns: ['occasion', 'name', 'year', 'start_date', 'end_date', 'source', 'fetched_at'] },
];

/** Python tables deliberately left behind. */
export const NOT_MIGRATED: Readonly<Record<string, string>> = {
  sku_revenue_monthly: 'sales metrics are not part of the new app',
};
