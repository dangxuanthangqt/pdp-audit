import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const odooProducts = sqliteTable('odoo_products', {
  sku: text('sku').primaryKey(),
  configuration: text('configuration'),
  productType: text('product_type'),
  activeOnline: integer('active_online', { mode: 'boolean' }),
  data: text('data', { mode: 'json' }).$type<Record<string, unknown>>().notNull(), // all mapped fields + bundle components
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
