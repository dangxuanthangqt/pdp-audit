import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Keyed by handle, like Python `audit/db.py` (Shopify handle is the only identifier that is
// always present and unique). `sku` is a plain indexed column holding the REAL variant SKU,
// NULL when there is none; Shopify allows the same SKU on two handles, so it is never unique.
// check_results / image_checks are keyed by handle (like Python). Only the human decisions in
// reviews / signoffs use the product key, derived in code as Python `signoff.product_key`:
// `sku || handle` (never stored here; an empty SKU counts as missing, so store NULL).
//
// Fingerprint rule: `price` and `compare_at_price` are REAL columns and are ALWAYS floats in
// Python (`19.0`, not `19`). TS reads them as JS numbers, so the fingerprint code must format
// those two fields as Python floats by field name, not by value.
export const products = sqliteTable(
  'products',
  {
    handle: text('handle').primaryKey(),
    sku: text('sku'),
    shopifyId: integer('shopify_id'),
    title: text('title'),
    price: real('price'),
    compareAtPrice: real('compare_at_price'), // NULL when not on sale
    available: integer('available', { mode: 'boolean' }),
    variantCount: integer('variant_count'),
    productType: text('product_type'), // Shopify product_type, not the Odoo configuration
    tags: text('tags', { mode: 'json' }).$type<string[]>(),
    descriptionHtml: text('description_html'),
    descriptionText: text('description_text'),
    coverText: text('cover_text'),
    insideText: text('inside_text'),
    imageUrls: text('image_urls', { mode: 'json' }).$type<string[]>(),
    shopifyUpdatedAt: text('shopify_updated_at'),
    jsonFetchedAt: text('json_fetched_at'),
    lastSeenAt: text('last_seen_at'),
    flashSale: integer('flash_sale', { mode: 'boolean' }), // NULL = PDP HTML not fetched yet
    flashSaleMetafield: text('flash_sale_metafield'),
    metafields: text('metafields', { mode: 'json' }).$type<Record<string, unknown>>(),
    personalize: integer('personalize', { mode: 'boolean' }), // NULL = unknown
    htmlFetchedAt: text('html_fetched_at'),
    htmlError: text('html_error'),
  },
  (t) => [index('ix_products_sku').on(t.sku)],
);

export const collections = sqliteTable('collections', {
  handle: text('handle').primaryKey(),
  title: text('title'),
  shopifyId: integer('shopify_id'),
  reportedCount: integer('reported_count'), // products_count from collections.json
  productCount: integer('product_count'), // products actually listed, set by a scan
  constructorId: text('constructor_id'),
  gridCount: integer('grid_count'),
  shopifyCount: integer('shopify_count'),
  gridError: text('grid_error'),
  onSite: integer('on_site', { mode: 'boolean' }),
  listedAt: text('listed_at'),
  membersRefreshedAt: text('members_refreshed_at'),
  lastScannedAt: text('last_scanned_at'),
  shopifyUpdatedAt: text('shopify_updated_at'),
});

// Membership is keyed by handle, as in Python (`seasons.py`, `views.py` join on handle).
export const collectionProducts = sqliteTable(
  'collection_products',
  {
    collection: text('collection').notNull(),
    handle: text('handle').notNull(),
    position: integer('position').notNull(),
    source: text('source'), // both / grid_only / shopify_only / shopify
  },
  (t) => [
    primaryKey({ columns: [t.collection, t.handle] }),
    index('ix_collection_products_handle').on(t.handle),
  ],
);

export const collectionChildren = sqliteTable(
  'collection_children',
  {
    parent: text('parent').notNull(), // collection page that shows the bubble
    child: text('child').notNull(), // collection the bubble links to
    position: integer('position').notNull(),
    label: text('label'),
    source: text('source').notNull(), // page / manual
    refreshedAt: text('refreshed_at'),
  },
  (t) => [primaryKey({ columns: [t.parent, t.child] })],
);
