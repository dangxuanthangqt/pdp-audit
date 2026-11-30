import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Keyed by SKU. `sku` holds the product_key: the SKU, or the handle when a product has no SKU.
export const products = sqliteTable(
  'products',
  {
    sku: text('sku').primaryKey(),
    handle: text('handle').notNull(),
    shopifyId: integer('shopify_id'),
    title: text('title'),
    priceCents: integer('price_cents'),
    price: real('price'), // original value kept as-is: it feeds the fingerprint
    compareAtCents: integer('compare_at_cents'),
    compareAtPrice: real('compare_at_price'), // NULL when not on sale
    available: integer('available', { mode: 'boolean' }),
    variantCount: integer('variant_count'),
    productType: text('product_type'), // Shopify product_type, not the Odoo configuration
    tags: text('tags', { mode: 'json' }).$type<string[]>(),
    descriptionHtml: text('description_html'),
    descriptionText: text('description_text'),
    coverText: text('cover_text'),
    insideText: text('inside_text'),
    frontText: text('front_text'),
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
    fingerprint: text('fingerprint'),
  },
  (t) => [uniqueIndex('ux_products_handle').on(t.handle)],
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

export const collectionProducts = sqliteTable(
  'collection_products',
  {
    collection: text('collection').notNull(),
    sku: text('sku').notNull(),
    position: integer('position').notNull(),
    source: text('source'), // both / grid_only / shopify_only / shopify
  },
  (t) => [
    primaryKey({ columns: [t.collection, t.sku] }),
    index('ix_collection_products_sku').on(t.sku),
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
