// Batched reads behind the per-product check rows (W2): the stored check results, the reviews and the image checks of a
// whole listing in one query per table and 500 keys, instead of three queries per product. A listing first reads only
// the result statuses of all its products (`statusOnly`: enough for filters and counts), then the full rows of the
// products on the page. basis / detail stay JSON text here and are parsed only for the rows actually built.

import { inArray, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults, imageChecks, reviews } from '@/lib/db/schema';
import { imageResultFromColumns, type StoredImageResult } from '@/lib/signoff/image-staleness';
import type { ReviewRow } from '@/lib/signoff/reviews';
import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';

/** A `check_results` row as stored (basis / detail: Python JSON text). */
export interface StoredCheckRow {
  status: string;
  reason: string | null;
  site_value: string | null;
  rule_text: string | null;
  basis: string | null;
  detail: string | null;
  checked_at: string | null;
}

export interface RowSources {
  /** False: results carry only `status` (the other columns are null), enough for listing filters and counts. */
  readonly full: boolean;
  /** check item -> stored result of a handle (empty when never checked). */
  results(handle: string): ReadonlyMap<string, StoredCheckRow>;
  /** check item -> review of a product key (Python `review_map`). */
  reviews(key: string): Readonly<Record<string, ReviewRow>>;
  /** The stored image check of a handle (Python `image_desc.stored_result`), or null. */
  image(handle: string): StoredImageResult | null;
  /** The configurations not audited (the rules' skip list, read once for the batch). */
  readonly skip: ReadonlySet<string>;
}

const CHUNK = 500;
type CheckTuple = [handle: string, item: string, status: string, reason: string | null, site_value: string | null,
  rule_text: string | null, basis: string | null, detail: string | null, checked_at: string | null];
type ImageTuple = [handle: string, result: string | null, fingerprint: string | null, checked_at: string | null];

/** The stored JSON text of a result, decoded as drizzle's json column does (unreadable text throws, as before). */
const parseJsonText = (text: string | null): unknown => (text === null ? null : JSON.parse(text));
const EMPTY_RESULTS: ReadonlyMap<string, StoredCheckRow> = new Map();

function chunked<T>(keys: Iterable<string>, read: (part: string[]) => T[]): T[] {
  const all = [...new Set(keys)];
  const out: T[] = [];
  for (let i = 0; i < all.length; i += CHUNK) out.push(...read(all.slice(i, i + CHUNK)));
  return out;
}

/** Everything the rows of `handles` (results, image checks) and `keys` (reviews) need, read up front. */
export function loadRowSources(h: DbHandle, handles: Iterable<string>, keys: Iterable<string>, opts: { statusOnly?: boolean } = {}): RowSources {
  const handleList = [...handles];
  if (opts.statusOnly) return { ...loadSidePart(h, handleList, keys), full: false, results: statusResults(h, handleList) };
  // Array rows (`.values()`): the object mapping of `.all()` doubles the cost of these thousands of rows.
  const results = new Map<string, Map<string, StoredCheckRow>>();
  const resultRows = chunked(handleList, (part) => h.db.select({
    handle: checkResults.handle, item: checkResults.checkItem, status: checkResults.status, reason: checkResults.reason,
    site_value: checkResults.siteValue, rule_text: checkResults.ruleText,
    basis: sql`${checkResults.basis}`, detail: sql`${checkResults.detail}`, // raw text, parsed per built row
    checked_at: checkResults.checkedAt,
  }).from(checkResults).where(inArray(checkResults.handle, part)).values() as CheckTuple[]);
  for (const [handle, item, status, reason, site_value, rule_text, basis, detail, checked_at] of resultRows) {
    let m = results.get(handle);
    if (!m) results.set(handle, (m = new Map()));
    m.set(item, { status, reason, site_value, rule_text, basis, detail, checked_at });
  }

  return { ...loadSidePart(h, handleList, keys), full: true, results: (handle) => results.get(handle) ?? EMPTY_RESULTS };
}

/** `results` with only the status of each row (one small query per 500 handles). */
function statusResults(h: DbHandle, handles: readonly string[]): RowSources['results'] {
  const out = new Map<string, Map<string, StoredCheckRow>>();
  const rows = chunked(handles, (part) => h.db.select({ handle: checkResults.handle, item: checkResults.checkItem, status: checkResults.status })
    .from(checkResults).where(inArray(checkResults.handle, part)).values() as [string, string, string][]);
  for (const [handle, item, status] of rows) {
    let m = out.get(handle);
    if (!m) out.set(handle, (m = new Map()));
    m.set(item, { status, reason: null, site_value: null, rule_text: null, basis: null, detail: null, checked_at: null });
  }
  return (handle) => out.get(handle) ?? EMPTY_RESULTS;
}

/** Reviews of `keys` and image checks of `handles`. */
function loadSidePart(h: DbHandle, handleList: readonly string[], keys: Iterable<string>): Pick<RowSources, 'reviews' | 'image' | 'skip'> {
  const reviewsByKey = new Map<string, Record<string, ReviewRow>>();
  const reviewRows = chunked(keys, (part) => h.db.select({
    product_key: reviews.productKey, check_item: reviews.checkItem, review_status: reviews.reviewStatus, note: reviews.note,
    status_at_review: reviews.statusAtReview, rule_wrong: reviews.ruleWrong, reviewer: reviews.reviewer, updated_at: reviews.updatedAt,
  }).from(reviews).where(inArray(reviews.productKey, part)).all());
  for (const r of reviewRows) {
    let m = reviewsByKey.get(r.product_key);
    if (!m) reviewsByKey.set(r.product_key, (m = {}));
    m[r.check_item] = r;
  }

  const images = new Map<string, StoredImageResult>();
  const imageRows = chunked(handleList, (part) => h.db.select({
    handle: imageChecks.handle, result: sql`${imageChecks.result}`, fingerprint: imageChecks.fingerprint, checkedAt: imageChecks.checkedAt,
  }).from(imageChecks).where(inArray(imageChecks.handle, part)).values() as ImageTuple[]);
  for (const [handle, result, fingerprint, checkedAt] of imageRows) {
    images.set(handle, imageResultFromColumns(parseJsonText(result), fingerprint, checkedAt));
  }

  return { reviews: (key) => reviewsByKey.get(key) ?? {}, image: (handle) => images.get(handle) ?? null, skip: currentSkipConfigurations() };
}
