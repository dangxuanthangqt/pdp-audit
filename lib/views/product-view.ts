// Per-product read model (Python `views.product_rows`, `product_view`, `collection_products`): one row per check
// item with its review, the product's display fields, worst status and Done / re-opened sign-off.
// Rows read their data from RowSources (row-sources.ts): a listing loads them once for all its products; a single
// product loads its own. `productCore` is the cheap form the listing filters and counts on (status and review per item,
// no JSON parsed): it uses the same `baseRow` as the full rows, so both always agree on every status.

import { isCheckStatus, MANUAL, money, PENDING } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { IMAGE_ITEM, ITEMS, SEASON_ITEM, type Area } from '@/lib/domain/check-items';
import type { ProductRecord } from '@/lib/domain/product';
import { collectionRows } from '@/lib/scan/product-store';
import { signoffMap } from '@/lib/signoff/done';
import { productKey } from '@/lib/signoff/product-key';
import { licenseName } from '@/lib/sources/odoo-fields';
import { imageRowFrom, imageStatusFrom, type BaseRow } from './image-row';
import { membershipNote, pdpUrl, showsSiteValue, thumb, worst } from './items';
import { listingOf, type FilterRow, type ListingCandidate, type ListingPart } from './listing';
import { loadRowSources, type RowSources } from './row-sources';
import type { Filters, ProductRow, ProductView, Signoff } from './types';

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

/** Where the rows of a product are shown and where their data comes from. */
export interface RowContext {
  collection: string | null;
  season: string | null;
  sources: RowSources;
}

/** One item's row before the review is attached; null when the item has no row here. `full` false: only the status is real. */
function baseRow(item: string, area: Area, prod: ProductRecord, ctx: RowContext, full: boolean): BaseRow | null {
  if (item === SEASON_ITEM) return ctx.season === null ? null : seasonGapRow(ctx.season);
  if (item === IMAGE_ITEM) {
    const res = ctx.sources.image(prod.handle);
    return full ? imageRowFrom(res, ctx.collection, prod, ctx.sources.skip) : { ...NOT_CHECKED, status: imageStatusFrom(res, prod, ctx.sources.skip) };
  }
  const r = ctx.sources.results(prod.handle).get(item);
  if (!r) return NOT_CHECKED;
  const status = isCheckStatus(r.status) ? r.status : MANUAL;
  if (!full) return { ...NOT_CHECKED, status };
  if (!ctx.sources.full) throw new Error('productRows needs full row sources, not status-only ones');
  return {
    status, reason: r.reason ?? '', site_value: showsSiteValue(item, area) ? (r.site_value ?? '') : '', rule_text: r.rule_text ?? '',
    basis: jsonColumn(r.basis, [], isStringList), detail: jsonColumn(r.detail, {}, isDict), checked_at: r.checked_at,
  };
}

export interface RowOptions {
  /** Rows read from these (a listing's batch); default: this product's own, read now. */
  sources?: RowSources;
  /** Listing rows: leave the image-check detail out (`detail_deferred`); the product API has it. */
  deferImageDetail?: boolean;
}

/** `product_rows(conn, prod, collection, season)`. */
export function productRows(
  h: DbHandle, prod: ProductRecord, collection: string | null = null, season: string | null = null, opts: RowOptions = {},
): ProductRow[] {
  const key = productKey(prod);
  const ctx: RowContext = { collection, season, sources: opts.sources ?? loadRowSources(h, [prod.handle], [key]) };
  const reviews = ctx.sources.reviews(key);
  const out: ProductRow[] = [];
  for (const [item, label, area] of ITEMS) {
    const base = baseRow(item, area, prod, ctx, true);
    if (!base) continue;
    const rv = reviews[item];
    const reviewStatus = rv?.review_status ?? '';
    const defer = opts.deferImageDetail && item === IMAGE_ITEM && Object.keys(base.detail).length > 0;
    out.push({
      ...base, item, label, area, ...(defer ? { detail: {}, detail_deferred: true } : {}),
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

const odooOf = (prod: ProductRecord) => (prod.odoo && Object.keys(prod.odoo).length ? prod.odoo : null);
/** `odoo.get("product_configuration") or ("Not in Odoo" if not odoo else "")`. */
const configurationOf = (prod: ProductRecord): string => {
  const odoo = odooOf(prod);
  return odoo?.product_configuration || (odoo ? '' : 'Not in Odoo');
};

/** `product_view(conn, prod, collection, signoffs, season)`. */
export function productView(
  h: DbHandle, prod: ProductRecord, collection: string | null, signoffs: Record<string, Signoff>, season: string | null = null,
  opts: RowOptions = {},
): ProductView {
  const odoo = odooOf(prod);
  const key = productKey(prod);
  const so = signoffs[key];
  const rows = productRows(h, prod, collection, season, opts);
  const images = prod.image_urls ?? [];
  return {
    handle: prod.handle, sku: prod.sku || '', key, title: prod.title || '', url: pdpUrl(prod.handle), images,
    thumbs: images.map((u) => thumb(u)),
    configuration: configurationOf(prod), license: (odoo && licenseName(odoo)) || 'Non-license',
    price: money(prod.price), compare_at: prod.compare_at_price ? money(prod.compare_at_price) : '',
    available: Boolean(prod.available), flash_sale: prod.flash_sale ?? null,
    description_text: prod.description_text || '', cover: prod.cover_text || '', inside: prod.inside_text || '',
    membership: prod.membership ?? null, membership_note: membershipNote(prod.membership),
    rows, worst: worst(rows.map((r) => r.status)),
    done: so && so.active ? so : null,
    reopened: so && !so.active && so.reopened_at ? so : null,
  };
}

/** What a listing filters and counts on: the product fields of `_matches` and each row's item, area, status, review. */
export interface ProductCore extends ListingCandidate {
  rec: ProductRecord;
}

export function productCore(prod: ProductRecord, ctx: RowContext, signoffs: Record<string, Signoff>): ProductCore {
  const key = productKey(prod);
  const reviews = ctx.sources.reviews(key);
  const rows: FilterRow[] = [];
  for (const [item, , area] of ITEMS) {
    const base = baseRow(item, area, prod, ctx, false);
    if (base) rows.push({ item, area, status: base.status, review_status: (reviews[item]?.review_status ?? '') as ProductRow['review_status'] });
  }
  return {
    rec: prod, handle: prod.handle, sku: prod.sku || '', key, title: prod.title || '', configuration: configurationOf(prod),
    membership: prod.membership ?? null, done: Boolean(signoffs[key]?.active), rows,
  };
}

/** Full views of `recs` (Excel export, Done-all-pass), every row read in one batch. */
export function productViews(h: DbHandle, recs: readonly ProductRecord[], collection: string | null, season: string | null = null): ProductView[] {
  const keys = recs.map(productKey);
  const sources = loadRowSources(h, recs.map((p) => p.handle), keys);
  const sos = signoffMap(h, keys);
  return recs.map((p) => productView(h, p, collection, sos, season, { sources }));
}

/** `collection_products(conn, handle)`: every product of a collection in page order. */
export function collectionProducts(h: DbHandle, handle: string): ProductView[] {
  return productViews(h, collectionRows(h, handle), handle);
}

/**
 * The listing part of a collection or season page over `recs` (page order): the statuses of every product read in one
 * batch for the filters and counts (cheap cores), then the full rows and views (image-check detail deferred) of the
 * products on the page only.
 */
export function listingOverRecords(h: DbHandle, recs: readonly ProductRecord[], f: Filters, collection: string | null, season: string | null): ListingPart {
  const keys = recs.map(productKey);
  const ctx: RowContext = { collection, season, sources: loadRowSources(h, recs.map((p) => p.handle), keys, { statusOnly: true }) };
  const sos = signoffMap(h, keys);
  const cores = recs.map((p) => productCore(p, ctx, sos));
  return listingOf(cores, f, (page) => {
    const sources = loadRowSources(h, page.map((c) => c.handle), page.map((c) => c.key));
    return page.map((c) => productView(h, c.rec, collection, sos, season, { sources, deferImageDetail: true }));
  });
}
