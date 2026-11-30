// A storefront product as the checks and read models see it (Python `data._product_dict`: every `products` column,
// JSON columns decoded, joined with the Odoo record; `membership` from collection_products.source when read
// through a collection).
//
// Naming convention of the port: records that mirror Python dicts which are stored, hashed or compared with the
// Python golden data keep Python's snake_case keys (ProductRecord, OdooProduct, CheckResult, view DTOs).
// TS-only structures (options, snapshots, clients) use camelCase.

import type { OdooProduct } from './odoo-product';

/** Where a product of a collection comes from (`collection_products.source`). */
export const MEMBERSHIPS = ['both', 'grid_only', 'shopify_only', 'shopify', 'grid'] as const;
export type Membership = (typeof MEMBERSHIPS)[number];

/**
 * What a checker receives (Python docstring of checks/price.py): storefront fields + `odoo` (null = not in the Odoo
 * export). A missing optional key behaves like Python `prod.get(k)` → None.
 */
export interface CheckProduct {
  handle: string;
  sku?: string | null;
  title?: string | null;
  /** Selling price (Python float). */
  price?: number | null;
  compare_at_price?: number | null;
  /** true / false, or null = PDP HTML not fetched (badge unknown). */
  flash_sale?: boolean | null;
  variant_count?: number | null;
  description_text?: string | null;
  cover_text?: string | null;
  inside_text?: string | null;
  metafields?: Record<string, unknown>;
  image_urls?: string[];
  personalize?: boolean | null;
  odoo: OdooProduct | null;
}

/** A full `products` row (product_row / collection_rows). SQLite 0/1 flags are booleans here. */
export interface ProductRecord extends CheckProduct {
  sku: string | null;
  shopify_id: number | null;
  title: string | null;
  price: number | null;
  compare_at_price: number | null;
  available: boolean | null;
  variant_count: number | null;
  /** Shopify product_type, not the Odoo configuration. */
  product_type: string | null;
  tags: string[];
  description_html: string | null;
  description_text: string | null;
  cover_text: string | null;
  inside_text: string | null;
  image_urls: string[];
  shopify_updated_at: string | null;
  json_fetched_at: string | null;
  /** Last catalog refresh / scan that saw it on the site (local naive ISO, see lib/db/time.ts). */
  last_seen_at: string | null;
  flash_sale: boolean | null;
  flash_sale_metafield: string | null;
  metafields: Record<string, unknown>;
  personalize: boolean | null;
  html_fetched_at: string | null;
  html_error: string | null;
  /** Set when the row was read through a collection. */
  membership?: Membership | null;
}

/** Python `signoff.product_key`: SKU, or the handle when there is no SKU. Keys reviews and signoffs. */
export const productKey = (p: Pick<CheckProduct, 'handle' | 'sku'>): string => p.sku || p.handle;
