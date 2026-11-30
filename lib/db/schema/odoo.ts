import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Python value kinds that JSON.parse cannot tell apart (`19` vs `19.0`, `None` vs missing). */
export const PY_TYPES = ['int', 'float', 'str', 'bool', 'none'] as const;
export type PyType = (typeof PY_TYPES)[number];

export const odooProducts = sqliteTable('odoo_products', {
  sku: text('sku').primaryKey(),
  configuration: text('configuration'),
  productType: text('product_type'),
  activeOnline: integer('active_online', { mode: 'boolean' }),
  data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull(), // all mapped fields + bundle components
  // field -> Python type at import time. JSON.parse turns `19.0` into 19, but signoff fingerprints
  // hash Python's json.dumps text, so retail_price / compare_at_price / original_msrp / unit_count
  // must be formatted from this map (212 real SKUs have float prices). `{}` = types unknown.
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
