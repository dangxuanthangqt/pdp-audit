import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Python value kinds that JSON.parse cannot tell apart (`19` vs `19.0`, `None` vs missing). The names are
 * exactly what Python `type(v).__name__` gives (`"None"` for None), as written in the golden fixtures
 * (`scripts/python/_common.type_name`, tests/fixtures/golden `python_types`).
 */
export const PY_TYPES = ['int', 'float', 'str', 'bool', 'None'] as const;
export type PyType = (typeof PY_TYPES)[number];

export const isPyType = (v: unknown): v is PyType => (PY_TYPES as readonly unknown[]).includes(v);

export const odooProducts = sqliteTable('odoo_products', {
  sku: text('sku').primaryKey(),
  configuration: text('configuration'),
  productType: text('product_type'),
  activeOnline: integer('active_online', { mode: 'boolean' }),
  data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull(), // all mapped fields + bundle components
  // Python type of every scalar leaf of `data`, at import time. JSON.parse turns `19.0` into 19, but signoff
  // fingerprints hash Python's json.dumps text, so retail_price / compare_at_price / original_msrp /
  // unit_count (and bundle `components[i].qty`, which can be int, float or None) are formatted from this map
  // (212 real SKUs have float prices). Same shape as the fixtures' `python_types` (scripts/python/README.md):
  //   path -> PyType, dict key `a.b`, list element `a[0]` (index), non-empty all-string list `a[]`;
  //   e.g. {"retail_price": "float", "occasion": "None", "components[0].qty": "int"}.
  // Keys here are relative to `data`; fingerprint snapshots prefix them (`odoo.retail_price`, `site.price`).
  // Phase 06 (import from the Python audit.db) must derive it from Python's raw value types: read
  // `odoo_products.data` TEXT with a type-preserving parse (`19.0` is a float) or have Python emit
  // `python_types()`, BEFORE JSON.parse drops the difference; deriving it from parsed JS numbers cannot
  // recover the 212 float SKUs. `{}` = types unknown: the fingerprint code must refuse (or log) when it
  // finds a numeric Odoo field with no entry, never default to "int by value".
  dataTypes: text('data_types', { mode: 'json' }).$type<Record<string, PyType>>().notNull().default({}),
});

export const odooImports = sqliteTable(
  'odoo_imports',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    storedPath: text('stored_path').notNull(),
    originalName: text('original_name'),
    exportDate: text('export_date'),
    uploadedAt: text('uploaded_at').notNull(),
    rowCount: integer('row_count'),
    activeOnlineCount: integer('active_online_count'),
    warnings: text('warnings', { mode: 'json' }).$type<string[]>(),
    status: text('status', { enum: ['valid', 'rejected'] }).notNull(),
    loadedAt: text('loaded_at'),
  },
  (t) => [check('ck_odoo_imports_status', sql`${t.status} in ('valid', 'rejected')`)],
);
