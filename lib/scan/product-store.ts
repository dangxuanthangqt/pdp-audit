// Product rows keyed by handle (Python `db.upsert_product_json`, `db.update_product_html`, `db.odoo_product`,
// `data.product_row`, `data.collection_rows`). JSON list/dict columns are written as Python `json.dumps(...,
// ensure_ascii=False)` text so the stored text reads like the Python tool's. `sku` is the real variant SKU or NULL.

import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, odooProducts, products } from '@/lib/db/schema';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { MEMBERSHIPS, type Membership, type ProductRecord } from '@/lib/domain/product';
import type { NormalizedProduct } from '@/lib/fetch/product-normalize';
import type { ParsedPdp } from '@/lib/fetch/html-parse';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import type { Writer } from './meta';

const pyJson = (v: unknown) => sql`${pyJsonDumps(v, { ensureAscii: false })}`;
/** `excluded.<column>` of an upsert. */
const excluded = (column: { name: string }) => sql.raw(`excluded."${column.name}"`);

/** The storefront-JSON part of a product (Python `_JSON_FIELDS`), keyed by the TS column names. */
const JSON_COLUMNS = [
  'shopifyId', 'sku', 'title', 'price', 'compareAtPrice', 'available', 'variantCount', 'productType', 'tags',
  'descriptionHtml', 'descriptionText', 'coverText', 'insideText', 'imageUrls', 'shopifyUpdatedAt', 'jsonFetchedAt', 'lastSeenAt',
] as const;

/** Inside a transaction: store the storefront-JSON part, leave the PDP-HTML fields alone. */
export function upsertProductJsonTx(tx: Writer, rec: NormalizedProduct, fetchedAt: string): void {
  const values = {
    handle: rec.handle,
    shopifyId: rec.shopify_id ?? null,
    sku: rec.sku || null, // an empty SKU is "no SKU": never store ""
    title: rec.title ?? null,
    price: rec.price ?? null,
    compareAtPrice: rec.compare_at_price ?? null,
    available: Boolean(rec.available),
    variantCount: rec.variant_count ?? null,
    productType: rec.product_type ?? null,
    tags: pyJson(rec.tags ?? []),
    descriptionHtml: rec.description_html ?? null,
    descriptionText: rec.description_text ?? null,
    coverText: rec.cover_text ?? null,
    insideText: rec.inside_text ?? null,
    imageUrls: pyJson(rec.image_urls ?? []),
    shopifyUpdatedAt: rec.shopify_updated_at ?? null,
    jsonFetchedAt: fetchedAt,
    lastSeenAt: fetchedAt,
  };
  // The .js endpoint has no updated_at: keep the stored value instead of blanking it (Python COALESCE).
  const set = Object.fromEntries(JSON_COLUMNS.map((k) => [k, excluded(products[k])]));
  set.shopifyUpdatedAt = sql`COALESCE(${excluded(products.shopifyUpdatedAt)}, ${products.shopifyUpdatedAt})`;
  tx.insert(products).values(values).onConflictDoUpdate({ target: products.handle, set }).run();
}

export function upsertProductJson(h: DbHandle, rec: NormalizedProduct, fetchedAt: string): void {
  h.db.transaction((tx) => upsertProductJsonTx(tx, rec, fetchedAt));
}

/** `db.update_product_html`: parsed null records only the error. */
export function updateProductHtml(
  h: DbHandle | { db: Writer }, handle: string, parsed: Partial<ParsedPdp> | null, fetchedAt: string, error: string | null = null,
): void {
  const where = eq(products.handle, handle);
  if (parsed === null) {
    h.db.update(products).set({ htmlError: error, htmlFetchedAt: fetchedAt }).where(where).run();
    return;
  }
  h.db.update(products).set({
    flashSale: Boolean(parsed.flash_sale),
    flashSaleMetafield: parsed.flash_sale_metafield ?? null,
    metafields: pyJson(parsed.metafields ?? {}),
    personalize: parsed.personalize === undefined || parsed.personalize === null ? null : Boolean(parsed.personalize),
    htmlFetchedAt: fetchedAt,
    htmlError: null,
  }).where(where).run();
}

/** `db.odoo_product`: the Odoo record of a SKU (null for no SKU or one not in the export). */
export function odooProduct(h: DbHandle, sku: string | null | undefined): OdooProduct | null {
  if (!sku) return null;
  const row = h.db.select({ data: odooProducts.data }).from(odooProducts).where(eq(odooProducts.sku, sku)).get();
  return (row?.data as OdooProduct | undefined) ?? null;
}

type ProductRow = typeof products.$inferSelect;

const asMembership = (v: string | null): Membership | null =>
  v !== null && (MEMBERSHIPS as readonly string[]).includes(v) ? (v as Membership) : null;

/** `data._product_dict`: every column (snake_case), JSON columns decoded ([] / {} when empty), plus `odoo`. */
function toRecord(p: ProductRow, odoo: OdooProduct | null): ProductRecord {
  return {
    handle: p.handle, sku: p.sku, shopify_id: p.shopifyId, title: p.title, price: p.price, compare_at_price: p.compareAtPrice,
    available: p.available, variant_count: p.variantCount, product_type: p.productType, tags: p.tags ?? [],
    description_html: p.descriptionHtml, description_text: p.descriptionText, cover_text: p.coverText, inside_text: p.insideText,
    image_urls: p.imageUrls ?? [], shopify_updated_at: p.shopifyUpdatedAt, json_fetched_at: p.jsonFetchedAt,
    last_seen_at: p.lastSeenAt, flash_sale: p.flashSale, flash_sale_metafield: p.flashSaleMetafield,
    metafields: p.metafields ?? {}, personalize: p.personalize, html_fetched_at: p.htmlFetchedAt, html_error: p.htmlError,
    odoo: p.sku ? odoo : null,
  };
}

/** `data.product_row`. */
export function productRow(h: DbHandle, handle: string): ProductRecord | null {
  const row = h.db.select({ p: products, odoo: odooProducts.data }).from(products)
    .leftJoin(odooProducts, eq(odooProducts.sku, products.sku)).where(eq(products.handle, handle)).get();
  return row ? toRecord(row.p, (row.odoo as OdooProduct | null) ?? null) : null;
}

/** `data.product_row` for many handles at once (one query per 500), in the order given; unknown handles are left out. */
export function productRecords(h: DbHandle, handles: readonly string[]): ProductRecord[] {
  const found = new Map<string, ProductRecord>();
  const unique = [...new Set(handles)];
  for (let i = 0; i < unique.length; i += 500) {
    const rows = h.db.select({ p: products, odoo: odooProducts.data }).from(products)
      .leftJoin(odooProducts, eq(odooProducts.sku, products.sku)).where(inArray(products.handle, unique.slice(i, i + 500))).all();
    for (const r of rows) found.set(r.p.handle, toRecord(r.p, (r.odoo as OdooProduct | null) ?? null));
  }
  return handles.map((x) => found.get(x)).filter((p) => p !== undefined);
}

/** `data.collection_rows`: the products of a scanned collection in page order, with `membership`. */
export function collectionRows(h: DbHandle, handle: string): ProductRecord[] {
  return h.db.select({ p: products, membership: collectionProducts.source, odoo: odooProducts.data })
    .from(collectionProducts)
    .innerJoin(products, eq(products.handle, collectionProducts.handle))
    .leftJoin(odooProducts, eq(odooProducts.sku, products.sku))
    .where(eq(collectionProducts.collection, handle))
    .orderBy(asc(collectionProducts.position))
    .all()
    .map((r) => ({ ...toRecord(r.p, (r.odoo as OdooProduct | null) ?? null), membership: asMembership(r.membership) }));
}

/** Whether a product row exists (the members read: grid products missing from the local catalog are left out). */
export function hasProduct(h: DbHandle, handle: string): boolean {
  return h.db.select({ handle: products.handle }).from(products).where(eq(products.handle, handle)).get() !== undefined;
}
