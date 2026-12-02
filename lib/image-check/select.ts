// Which products an image batch covers (Python `select_products`): page order, minus Done products, configurations
// that are not audited, products already checked on unchanged content (unless `recheck`) and products without
// images; optional handle list, sentiment filter and limit. A batch over a page and its bubbles takes each product
// once, at its first place (page first, then the bubbles in their order).

import type { DbHandle } from '@/lib/db/client';
import { currentSkipConfigurations, isSkippedConfiguration } from '@/lib/rules/skip-configurations';
import type { ProductRecord } from '@/lib/domain/product';
import { casefold } from '@/lib/py-compat/casefold';
import { childrenOf } from '@/lib/scan/bubbles';
import { collectionRows } from '@/lib/scan/product-store';
import { isDone } from '@/lib/signoff/done';
import { imageNeedsCheck } from '@/lib/signoff/image-staleness';
import { productKey } from '@/lib/signoff/product-key';

export type SkipCounts = { done: number; configuration: number; already_checked: number; no_images: number };

export interface SelectOptions {
  /** Also products already checked whose content is unchanged (Python `--recheck`). */
  recheck?: boolean;
  limit?: number | null;
  /** Only these handles (an empty list means all, like Python's `if handles:`). */
  handles?: readonly string[] | null;
  /** Leave out sentiment sets (configuration contains "Sentiment"). */
  noSentiment?: boolean;
  /** Only sentiment sets. */
  onlySentiment?: boolean;
}

const isSentiment = (p: ProductRecord): boolean => casefold(p.odoo?.product_configuration || '').includes('sentiment');

/** `select_products` over rows already read (page order). */
export function selectFromRows(h: DbHandle, all: ProductRecord[], opts: SelectOptions = {}): [ProductRecord[], SkipCounts] {
  let rows = all;
  if (opts.handles?.length) {
    const wanted = new Set(opts.handles);
    rows = rows.filter((r) => wanted.has(r.handle));
  }
  if (opts.noSentiment) rows = rows.filter((r) => !isSentiment(r));
  if (opts.onlySentiment) rows = rows.filter(isSentiment);
  const skipped: SkipCounts = { done: 0, configuration: 0, already_checked: 0, no_images: 0 };
  let out: ProductRecord[] = [];
  const skip = currentSkipConfigurations();
  for (const p of rows) {
    if (isDone(h, productKey(p))) skipped.done += 1;
    else if (isSkippedConfiguration(p.odoo?.product_configuration, skip)) skipped.configuration += 1;
    else if (!opts.recheck && !imageNeedsCheck(h.db, p)) skipped.already_checked += 1;
    else if (!p.image_urls?.length) skipped.no_images += 1;
    else out.push(p);
  }
  if (opts.limit !== null && opts.limit !== undefined) out = out.slice(0, opts.limit); // Python out[:limit]
  return [out, skipped];
}

/** `select_products(conn, collection, ...)`: products to check, in page order, plus what was left out and why. */
export function selectProducts(h: DbHandle, collection: string, opts: SelectOptions = {}): [ProductRecord[], SkipCounts] {
  return selectFromRows(h, collectionRows(h, collection), opts);
}

/** The collections of a batch: the page, then (with `bubbles`) its bubble collections in their order. */
export function batchCollections(h: DbHandle, collection: string, bubbles: boolean): string[] {
  return bubbles ? [collection, ...childrenOf(h, collection).map((c) => c.child).filter((c) => c !== collection)] : [collection];
}

/** The rows of several collections in page order, each product once at its first place. */
export function rowsOfCollections(h: DbHandle, collections: readonly string[]): ProductRecord[] {
  const seen = new Set<string>();
  const out: ProductRecord[] = [];
  for (const c of collections) {
    for (const r of collectionRows(h, c)) {
      if (seen.has(r.handle)) continue;
      seen.add(r.handle);
      out.push(r);
    }
  }
  return out;
}
