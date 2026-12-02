// The few real products a profile's live preview runs on: those of the profile's configuration (the Odoo
// `product_configuration` the checkers match it by) that have check results, read from the database (the last check of
// each product, what the screens show), never from the shop. Those that FAIL or need a MANUAL look come first (where a
// change is most likely to show), then those that PASS somewhere, then the rest (all skipped, no reference), each group
// by handle: the sample depends only on the stored results, so typing the same value twice shows the same products.

import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults, odooProducts, products } from '@/lib/db/schema';
import type { ProductRecord } from '@/lib/domain/product';
import { productRecords } from '@/lib/scan/product-store';

/** Products a preview runs on at most (the phase allows 5–10; 10 stays far under the 1.5 s budget on the dev data copy). */
export const PREVIEW_SAMPLE_SIZE = 10;

export interface PreviewSample {
  /** At most the sample size, in sample order, as the checkers read them (with their Odoo record). */
  readonly products: readonly ProductRecord[];
  /** Every product of those configurations that has check results. */
  readonly total: number;
}

/** 0: a FAIL or MANUAL result; 1: a PASS; 2: only other statuses (skipped, no reference, pending). */
const rank = sql<number>`MIN(CASE WHEN ${checkResults.status} IN ('FAIL', 'MANUAL') THEN 0 WHEN ${checkResults.status} = 'PASS' THEN 1 ELSE 2 END)`;
const configuration = sql`json_extract(${odooProducts.data}, '$.product_configuration')`;

export function samplePreviewProducts(h: DbHandle, configurations: readonly string[], size = PREVIEW_SAMPLE_SIZE): PreviewSample {
  if (configurations.length === 0) return { products: [], total: 0 };
  const ranked = h.db.select({ handle: checkResults.handle, rank }).from(checkResults)
    .innerJoin(products, eq(products.handle, checkResults.handle))
    .innerJoin(odooProducts, eq(odooProducts.sku, products.sku))
    .where(inArray(configuration, [...configurations]))
    .groupBy(checkResults.handle)
    .orderBy(rank, asc(checkResults.handle))
    .all();
  return { products: productRecords(h, ranked.slice(0, size).map((r) => r.handle)), total: ranked.length };
}
