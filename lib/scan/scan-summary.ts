// What a collection scan reports (Python dataclass `data.ScanSummary`), camelCase like every TS-only structure, and
// the collection_products.source values. `byConfiguration` keeps first-counted order (Python Counter); a product
// without a configuration counts under "None", as Python prints it.

import type { OdooProduct } from '@/lib/domain/odoo-product';
import { isSkippedConfiguration } from '@/lib/rules/skip-configurations';

export interface ScanSummary {
  collection: string;
  title: string | null;
  products: number;
  inOdoo: number;
  notInOdoo: string[];
  notActiveInOdoo: string[];
  multiVariant: string[];
  skippedConfig: number;
  flashSale: string[];
  htmlErrors: string[];
  byConfiguration: Record<string, number>;
  requests: number;
  /** Live grid (Constructor) vs the Shopify collection. */
  constructorId: string | null;
  gridError: string | null;
  shopifyCount: number;
  /** On the live grid, not in the Shopify collection. */
  gridOnly: string[];
  /** In the Shopify collection, not on the live grid. */
  shopifyOnly: string[];
}

/** collection_products.source. GRID: on the live grid; the Shopify collection was not read (season list refresh). */
export const BOTH = 'both';
export const GRID_ONLY = 'grid_only';
export const SHOPIFY_ONLY = 'shopify_only';
export const SHOPIFY = 'shopify';
export const GRID = 'grid';

export function newScanSummary(collection: string, init: Partial<ScanSummary> = {}): ScanSummary {
  return {
    collection, title: null, products: 0, inOdoo: 0, notInOdoo: [], notActiveInOdoo: [], multiVariant: [], skippedConfig: 0,
    flashSale: [], htmlErrors: [], byConfiguration: {}, requests: 0, constructorId: null, gridError: null, shopifyCount: 0,
    gridOnly: [], shopifyOnly: [], ...init,
  };
}

/** One product found in Odoo: in_odoo, by_configuration and skipped_config, as both scans count them (`skip`: the rules' skip list). */
export function tallyOdoo(s: ScanSummary, op: OdooProduct, skip: ReadonlySet<string>): void {
  s.inOdoo += 1;
  const cfg = op.product_configuration ?? null;
  const key = cfg ?? 'None';
  s.byConfiguration[key] = (s.byConfiguration[key] ?? 0) + 1;
  if (isSkippedConfiguration(cfg, skip)) s.skippedConfig += 1;
}

/** `by_configuration.most_common()`: highest count first, ties in first-counted order. */
export const configurationsByCount = (s: ScanSummary): [string, number][] =>
  Object.entries(s.byConfiguration).sort((a, b) => b[1] - a[1]);
