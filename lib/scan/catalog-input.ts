// What the checkers need from the database (Python runner.py `_odoo_all` + the `products` scans of build_peer_index /
// build_name_index + meta catalog_refreshed_at), read in table order: rowid order is insertion order, which for
// odoo_products is the order of the rows in the export (odoo-load.ts) and for products the order they were first seen.

import { asc, sql } from 'drizzle-orm';
import type { CatalogInput, CatalogRow } from '@/lib/checks/context';
import type { DbHandle } from '@/lib/db/client';
import { odooProducts, products } from '@/lib/db/schema';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { getMeta } from './meta';

const rowid = sql`rowid`;

export function readCatalogInput(h: DbHandle): CatalogInput {
  const odoo = new Map<string, OdooProduct>();
  for (const r of h.db.select({ sku: odooProducts.sku, data: odooProducts.data }).from(odooProducts).orderBy(asc(rowid)).all()) {
    odoo.set(r.sku, r.data as OdooProduct);
  }
  const rows: CatalogRow[] = h.db.select({
    handle: products.handle, sku: products.sku, title: products.title, price: products.price,
    variant_count: products.variantCount, flash_sale: products.flashSale, last_seen_at: products.lastSeenAt,
  }).from(products).orderBy(asc(rowid)).all();
  return { odoo, products: rows, catalogRefreshedAt: getMeta(h.db, 'catalog_refreshed_at') };
}
