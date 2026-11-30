// /season/<slug> read model (Python `views.season_products`, `season_view`): Part A collections summary plus the
// Part B products (Odoo occasion is this season, but in none of its collections) as a listing with the
// "Seasonal collection" row. Part B products and their rows are read in batches (W2).

import { inArray, max } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults } from '@/lib/db/schema';
import type { ProductRecord } from '@/lib/domain/product';
import type { SeasonsConfig } from '@/lib/rules/rule-sets';
import { productRecords } from '@/lib/scan/product-store';
import { seasonSummary } from '@/lib/season/seasons';
import { activeDoneKeys } from '@/lib/signoff/done';
import { productKeysByHandle } from '@/lib/signoff/product-key';
import { listingOverRecords, productViews } from './product-view';
import type { Filters, ProductView, SeasonSummary, SeasonView } from './types';

/** The season summary, the Part B product records (page order) and the last check time of those products. */
function partBRecords(h: DbHandle, occasion: string, cfg: SeasonsConfig): [SeasonSummary, ProductRecord[], string | null] {
  const skuOf = Object.fromEntries(productKeysByHandle(h.db));
  const s = seasonSummary(h, occasion, cfg, { doneKeys: activeDoneKeys(h.db), skuOf });
  const recs = productRecords(h, s.part_b_handles);
  const checked = recs.length
    ? (h.db.select({ at: max(checkResults.checkedAt) }).from(checkResults).where(inArray(checkResults.handle, recs.map((p) => p.handle))).get()?.at ?? null)
    : null;
  return [s, recs, checked];
}

/** `season_products(conn, occasion, cfg)` → (summary, Part B product views, last check time of those products). */
export function seasonProducts(h: DbHandle, occasion: string, cfg: SeasonsConfig): [SeasonSummary, ProductView[], string | null] {
  const [s, recs, checked] = partBRecords(h, occasion, cfg);
  return [s, productViews(h, recs, null, occasion), checked];
}

/** `season_view(conn, occasion, f, cfg)`; `occasion` must be a key of `cfg.occasions`. */
export function seasonView(h: DbHandle, occasion: string, f: Filters, cfg: SeasonsConfig): SeasonView {
  const [s, recs, checked] = partBRecords(h, occasion, cfg);
  return {
    ...listingOverRecords(h, recs, f, null, occasion),
    kind: 'season', base_url: `/season/${s.slug}`, handle: s.slug, slug: s.slug, title: occasion, season: s, scanned: true,
    last_checked_at: checked, keywords: [...(cfg.occasions[occasion]?.keywords ?? [])],
  };
}
