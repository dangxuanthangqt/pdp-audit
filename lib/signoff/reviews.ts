// Per-row human review (Python `signoff.set_review` / `review_map`), keyed by (product key, check item). A field left
// out of a change is kept (Python's `...` sentinel); null / "" clears it. The row is deleted when status and note are
// both empty and the reviewer has not flagged the rule as wrong. `status_at_review` changes only with the review
// status: it feeds the "result changed since review" badge.
// NEW in the port: `rule_wrong` ("the rule itself is wrong"), kept across status / note edits.

import { and, eq } from 'drizzle-orm';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/checks/model';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { reviews } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';

/** `signoff.REVIEW_LABELS` (Excel "Review status" column, UI). */
export const REVIEW_LABELS: Readonly<Record<string, string>> = { '': '–', OK: 'OK', NEEDS_FIX: 'Needs fix', FIXED: 'Fixed' };

export const isReviewStatus = (v: unknown): v is ReviewStatus => (REVIEW_STATUSES as readonly unknown[]).includes(v);

/** A `reviews` row with the Python column names. */
export interface ReviewRow {
  product_key: string;
  check_item: string;
  review_status: string | null;
  note: string | null;
  status_at_review: string | null;
  rule_wrong: boolean;
  reviewer: string | null;
  updated_at: string | null;
}

/** What to change; an omitted (undefined) field is left as it is. `autoStatus` is stored only with `reviewStatus`. */
export interface ReviewChange {
  reviewStatus?: string | null;
  note?: string | null;
  autoStatus?: string | null;
  ruleWrong?: boolean;
}

export class InvalidReviewStatusError extends Error {
  constructor(value: string) {
    super(`Unknown review status '${value}'`);
    this.name = 'InvalidReviewStatusError';
  }
}

const COLUMNS = {
  product_key: reviews.productKey, check_item: reviews.checkItem, review_status: reviews.reviewStatus, note: reviews.note,
  status_at_review: reviews.statusAtReview, rule_wrong: reviews.ruleWrong, reviewer: reviews.reviewer, updated_at: reviews.updatedAt,
};

/** `review_map(conn, key)`: check item -> review row. */
export function reviewMap(db: DbHandle | Pick<AppDb, 'select'>, key: string): Record<string, ReviewRow> {
  const d = 'db' in db ? db.db : db;
  const rows = d.select(COLUMNS).from(reviews).where(eq(reviews.productKey, key)).all();
  return Object.fromEntries(rows.map((r) => [r.check_item, r]));
}

/** `set_review(conn, key, item, review_status=..., note=..., auto_status=None)` → the stored status and note. */
export function setReview(
  h: DbHandle, key: string, item: string, change: ReviewChange,
): { review_status: string | null; note: string | null; rule_wrong: boolean } {
  return h.db.transaction((tx) => {
    const where = and(eq(reviews.productKey, key), eq(reviews.checkItem, item));
    const cur = tx.select(COLUMNS).from(reviews).where(where).get();
    const rs = change.reviewStatus === undefined ? (cur?.review_status ?? null) : change.reviewStatus || null;
    const nt = change.note === undefined ? (cur?.note ?? null) : change.note || null;
    const rw = change.ruleWrong === undefined ? (cur?.rule_wrong ?? false) : change.ruleWrong;
    if (rs !== null && !isReviewStatus(rs)) throw new InvalidReviewStatusError(rs);
    const atReview = change.reviewStatus === undefined ? (cur?.status_at_review ?? null) : (change.autoStatus ?? null);
    if (rs === null && nt === null && !rw) {
      tx.delete(reviews).where(where).run();
    } else {
      const values = { reviewStatus: rs, note: nt, statusAtReview: atReview, ruleWrong: rw, updatedAt: nowIso() };
      tx.insert(reviews).values({ productKey: key, checkItem: item, ...values })
        .onConflictDoUpdate({ target: [reviews.productKey, reviews.checkItem], set: values }).run();
    }
    return { review_status: rs, note: nt, rule_wrong: rw };
  }, { behavior: 'immediate' }); // read-then-write: a deferred BEGIN fails SQLITE_BUSY_SNAPSHOT when the worker commits in between
}
