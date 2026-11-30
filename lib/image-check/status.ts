// Image-check progress (Python cli `cmd_image_status`, `needs_check`): the products of a page and its bubbles, how
// many are image-checked on current content and how many are pending (never checked, or changed since), split into
// sentiment sets and others, then per collection.

import { eq, inArray } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionChildren, collectionProducts, odooProducts, products } from '@/lib/db/schema';
import type { ProductRecord } from '@/lib/domain/product';
import { imageNeedsCheck } from '@/lib/signoff/image-staleness';
import { imagePendingHandles } from '@/lib/views/image-row';
import { batchCollections } from './select';

/** `needs_check(conn, prod)`: never image-checked, or checked on content that has changed since. */
export const needsCheck = (h: DbHandle, prod: ProductRecord): boolean => imageNeedsCheck(h.db, prod);

export interface ImageStatusRow {
  handle: string;
  /** NEW: the bubble caption (null for the page itself or a bubble without one). */
  label: string | null;
  /** NEW: whether the collection was scanned (has members); an unscanned bubble counts 0 products. */
  scanned: boolean;
  products: number;
  pending: number;
}

export interface ImageStatus {
  collection: string;
  bubbles: boolean;
  products: number;
  checked: number;
  pending: number;
  pending_sentiment: number;
  pending_other: number;
  collections: ImageStatusRow[];
}

/** `cmd_image_status`: the page (and, unless `bubbles` is false, its bubbles). */
export function imageStatus(h: DbHandle, parent: string, opts: { bubbles?: boolean } = {}): ImageStatus {
  const bubbles = opts.bubbles ?? true;
  const cols = batchCollections(h, parent, bubbles);
  const members = new Map<string, Set<string>>();
  const rows = h.db.select({ c: collectionProducts.collection, handle: collectionProducts.handle }).from(collectionProducts)
    .where(inArray(collectionProducts.collection, cols)).all();
  for (const r of rows) (members.get(r.handle) ?? members.set(r.handle, new Set()).get(r.handle)!).add(r.c);
  const pending = imagePendingHandles(h, members.keys());
  const labels = new Map(h.db.select({ child: collectionChildren.child, label: collectionChildren.label }).from(collectionChildren)
    .where(eq(collectionChildren.parent, parent)).all().map((r) => [r.child, r.label] as const));
  const sentiment = sentimentHandles(h, [...pending]);
  const perCol = cols.map((col) => {
    const hs = [...members].filter(([, cs]) => cs.has(col)).map(([x]) => x);
    return { handle: col, label: col === parent ? null : (labels.get(col) ?? null), scanned: hs.length > 0, products: hs.length,
      pending: hs.filter((x) => pending.has(x)).length };
  });
  return {
    collection: parent, bubbles, products: members.size, checked: members.size - pending.size, pending: pending.size,
    pending_sentiment: sentiment, pending_other: pending.size - sentiment, collections: perCol,
  };
}

/** How many of `handles` are sentiment sets: Odoo configuration contains "sentiment" (Python `.lower()`). */
function sentimentHandles(h: DbHandle, handles: string[]): number {
  let n = 0;
  for (let i = 0; i < handles.length; i += 500) {
    const rows = h.db.select({ data: odooProducts.data }).from(products).innerJoin(odooProducts, eq(odooProducts.sku, products.sku))
      .where(inArray(products.handle, handles.slice(i, i + 500))).all();
    for (const r of rows) {
      const cfg = (r.data as { product_configuration?: unknown } | null)?.product_configuration;
      if (typeof cfg === 'string' && cfg.toLowerCase().includes('sentiment')) n += 1;
    }
  }
  return n;
}
