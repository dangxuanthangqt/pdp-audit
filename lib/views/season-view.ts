// /season/<slug> read model (Python `views.season_products`, `season_view`): Part A collections summary plus the
// Part B products (Odoo occasion is this season, but in none of its collections) as a listing with the
// "Seasonal collection" row.

import { inArray, max } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults } from '@/lib/db/schema';
import type { SeasonsConfig } from '@/lib/rules/rule-sets';
import { productRow } from '@/lib/scan/product-store';
import { seasonSummary } from '@/lib/season/seasons';
import { signoffMap } from '@/lib/signoff/done';
import { productKeysByHandle } from '@/lib/signoff/product-key';
import { listing } from './listing';
import { productView } from './product-view';
import type { Filters, ProductView, SeasonSummary, SeasonView } from './types';

/** `season_products(conn, occasion, cfg)` → (summary, Part B product views, last check time of those products). */
export function seasonProducts(h: DbHandle, occasion: string, cfg: SeasonsConfig): [SeasonSummary, ProductView[], string | null] {
  const skuOf = Object.fromEntries(productKeysByHandle(h.db));
  const sos = signoffMap(h);
  const doneKeys = new Set(Object.values(sos).filter((s) => s.active).map((s) => s.sku));
  const s = seasonSummary(h, occasion, cfg, { doneKeys, skuOf });
  const rows = s.part_b_handles.map((x) => productRow(h, x)).filter((p) => p !== null);
  const products = rows.map((p) => productView(h, p, null, sos, occasion));
  const checked = rows.length
    ? (h.db.select({ at: max(checkResults.checkedAt) }).from(checkResults).where(inArray(checkResults.handle, rows.map((p) => p.handle))).get()?.at ?? null)
    : null;
  return [s, products, checked];
}

/** `season_view(conn, occasion, f, cfg)`; `occasion` must be a key of `cfg.occasions`. */
export function seasonView(h: DbHandle, occasion: string, f: Filters, cfg: SeasonsConfig): SeasonView {
  const [s, products, checked] = seasonProducts(h, occasion, cfg);
  return {
    ...listing(products, f),
    kind: 'season', base_url: `/season/${s.slug}`, handle: s.slug, slug: s.slug, title: occasion, season: s, scanned: true,
    last_checked_at: checked, keywords: [...(cfg.occasions[occasion]?.keywords ?? [])],
  };
}
