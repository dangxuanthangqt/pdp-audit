// Review mutations of the API (Python `web/app.py` api_review, api_reviews_bulk): the product key is derived from the
// handle on the server (a client cannot write under another product's key) and the auto status stored with a review
// status is read here, like Python `_auto_status`.

import { and, eq } from 'drizzle-orm';
import { PENDING, MANUAL } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { checkResults } from '@/lib/db/schema';
import { IMAGE_ITEM, SEASON_ITEM } from '@/lib/domain/check-items';
import { productRow } from '@/lib/scan/product-store';
import { productKeyOfHandle } from '@/lib/signoff/product-key';
import { setReview, type ReviewChange } from '@/lib/signoff/reviews';
import { HttpError } from './api-boundary';
import { imageRow } from './image-row';

/** `_auto_status(conn, handle, item)`: the status the row shows now. */
export function autoStatus(h: DbHandle, handle: string, item: string): string {
  if (item === SEASON_ITEM) return MANUAL;
  if (item === IMAGE_ITEM) return imageRow(h.db, handle, null, productRow(h, handle)).status;
  const r = h.db.select({ status: checkResults.status }).from(checkResults)
    .where(and(eq(checkResults.handle, handle), eq(checkResults.checkItem, item))).get();
  return r?.status ?? PENDING;
}

/** The product key of `handle`; 404 when unknown, 409 when the client's `key` is stale (the SKU changed). */
export function keyFor(h: DbHandle, handle: string, clientKey?: string): string {
  const key = productKeyOfHandle(h.db, handle);
  if (key === null) throw new HttpError(404, `No product with handle '${handle}'.`);
  if (clientKey !== undefined && clientKey !== key) {
    throw new HttpError(409, `The product key of '${handle}' is now '${key}' (the page shows '${clientKey}'); reload the page.`);
  }
  return key;
}

export interface ReviewInput {
  handle: string;
  key?: string;
  item: string;
  review_status?: string | null;
  note?: string | null;
  rule_wrong?: boolean;
}

/** One review change; a status change stores the current auto status with it. */
export function applyReview(h: DbHandle, r: ReviewInput, status?: { review_status?: string | null; note?: string | null }) {
  const key = keyFor(h, r.handle, r.key);
  const src = status ?? r;
  const change: ReviewChange = {};
  if (src.review_status !== undefined) {
    change.reviewStatus = src.review_status || null;
    change.autoStatus = autoStatus(h, r.handle, r.item);
  }
  if (src.note !== undefined) change.note = src.note;
  if (r.rule_wrong !== undefined) change.ruleWrong = r.rule_wrong;
  return setReview(h, key, r.item, change);
}
