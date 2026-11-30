// Per-product read model (Python `views.product_rows`, `product_view`, `collection_products`): one row per check
// item with its review, the product's display fields, worst status and Done / re-opened sign-off.

import { eq, sql } from 'drizzle-orm';
import { isCheckStatus, MANUAL, money, PENDING, type CheckStatus } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { checkResults } from '@/lib/db/schema';
import { IMAGE_ITEM, ITEMS, SEASON_ITEM } from '@/lib/domain/check-items';
import type { ProductRecord } from '@/lib/domain/product';
import { collectionRows } from '@/lib/scan/product-store';
import { signoffMap } from '@/lib/signoff/done';
import { productKey } from '@/lib/signoff/product-key';
import { reviewMap } from '@/lib/signoff/reviews';
import { licenseName } from '@/lib/sources/odoo-fields';
import { imageRow, type BaseRow } from './image-row';
import { membershipNote, pdpUrl, showsSiteValue, thumb, worst } from './items';
import type { ProductRow, ProductView, Signoff } from './types';

/** `season_gap_row(season)`: Part B products of a season page. */
export const seasonGapRow = (season: string): BaseRow => ({
  status: MANUAL, reason: `Not yet in any ${season} collection`, site_value: '',
  rule_text: 'Odoo occasion is this season, but the product is in none of its collections (docs/SEASONS.md)',
  basis: [], detail: {}, checked_at: null,
});

const NOT_CHECKED: BaseRow = {
  status: PENDING, reason: 'Not checked yet – rescan the collection', site_value: '', rule_text: '', basis: [], detail: {}, checked_at: null,
};

/** JSON text of a basis / detail column (Python `json.loads(x or default)`), shaped for the row contract. */
function jsonColumn<T>(text: string | null, fallback: T, ok: (v: unknown) => v is T): T {
  if (!text) return fallback;
  const v: unknown = JSON.parse(text);
  return ok(v) ? v : fallback;
}
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isDict = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The stored check results of one handle, by item (basis / detail parsed from their Python JSON text). */
function storedRows(h: DbHandle, handle: string): Map<string, BaseRow> {
  const rows = h.db.select({
    item: checkResults.checkItem, status: checkResults.status, reason: checkResults.reason, site_value: checkResults.siteValue,
    rule_text: checkResults.ruleText, basis: sql<string | null>`${checkResults.basis}`, detail: sql<string | null>`${checkResults.detail}`,
    checked_at: checkResults.checkedAt,
  }).from(checkResults).where(eq(checkResults.handle, handle)).all();
  return new Map(rows.map((r) => [r.item, {
    status: (isCheckStatus(r.status) ? r.status : MANUAL) as CheckStatus, reason: r.reason ?? '', site_value: r.site_value ?? '',
    rule_text: r.rule_text ?? '', basis: jsonColumn(r.basis, [], isStringList), detail: jsonColumn(r.detail, {}, isDict), checked_at: r.checked_at,
  }]));
}

/** `product_rows(conn, prod, collection, season)`. */
export function productRows(h: DbHandle, prod: ProductRecord, collection: string | null = null, season: string | null = null): ProductRow[] {
  const results = storedRows(h, prod.handle);
  const reviews = reviewMap(h, productKey(prod));
  const out: ProductRow[] = [];
  for (const [item, label, area] of ITEMS) {
    let base: BaseRow;
    if (item === SEASON_ITEM) {
      if (season === null) continue;
      base = seasonGapRow(season);
    } else if (item === IMAGE_ITEM) base = imageRow(h.db, prod.handle, collection, prod);
    else {
      const r = results.get(item);
      base = r ? { ...r, site_value: showsSiteValue(item, area) ? r.site_value : '' } : NOT_CHECKED;
    }
    const rv = reviews[item];
    const reviewStatus = rv?.review_status ?? '';
    out.push({
      ...base, item, label, area,
      review_status: reviewStatus as ProductRow['review_status'], note: rv?.note ?? '', status_at_review: rv?.status_at_review ?? null,
      changed_since_review: Boolean(reviewStatus && rv?.status_at_review && rv.status_at_review !== base.status),
      rule_wrong: rv?.rule_wrong ?? false,
      // "Fixed" but a check that ran after the review still FAILs
      fixed_but_failing: reviewStatus === 'FIXED' && base.status === 'FAIL' && Boolean(base.checked_at && rv?.updated_at && base.checked_at > rv.updated_at),
      review_updated_at: rv?.updated_at ?? null,
    });
  }
  return out;
}

/** `product_view(conn, prod, collection, signoffs, season)`. */
export function productView(
  h: DbHandle, prod: ProductRecord, collection: string | null, signoffs: Record<string, Signoff>, season: string | null = null,
): ProductView {
  const odoo = prod.odoo && Object.keys(prod.odoo).length ? prod.odoo : null;
  const key = productKey(prod);
  const so = signoffs[key];
  const rows = productRows(h, prod, collection, season);
  const images = prod.image_urls ?? [];
  const cfg = odoo?.product_configuration;
  return {
    handle: prod.handle, sku: prod.sku || '', key, title: prod.title || '', url: pdpUrl(prod.handle), images,
    thumbs: images.map((u) => thumb(u)),
    configuration: cfg || (odoo ? '' : 'Not in Odoo'), license: (odoo && licenseName(odoo)) || 'Non-license',
    price: money(prod.price), compare_at: prod.compare_at_price ? money(prod.compare_at_price) : '',
    available: Boolean(prod.available), flash_sale: prod.flash_sale ?? null,
    description_text: prod.description_text || '', cover: prod.cover_text || '', inside: prod.inside_text || '',
    membership: prod.membership ?? null, membership_note: membershipNote(prod.membership),
    rows, worst: worst(rows.map((r) => r.status)),
    done: so && so.active ? so : null,
    reopened: so && !so.active && so.reopened_at ? so : null,
  };
}

/** `collection_products(conn, handle)`: every product of a collection in page order. */
export function collectionProducts(h: DbHandle, handle: string): ProductView[] {
  const sos = signoffMap(h);
  return collectionRows(h, handle).map((p) => productView(h, p, handle, sos));
}
