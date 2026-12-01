// NEW (phase 04): dashboard catalog health and review counts.
// `health` puts every audited product (a handle with check results, the same set as `tiles.audited`) into exactly one
// bucket by priority FAIL > MANUAL > NO_REFERENCE, else clean, so the buckets sum to `tiles.audited`. Done products
// count as clean: the tiles leave them out of fail/manual/no_reference, so `health.fail === tiles.fail` and
// `health.fail + health.manual_only` = active products with a FAIL or a MANUAL result.
// `reviews` counts review rows by status, the same rows `tiles.needs_fix` has always counted (one grouped query).

import { inArray, sql } from 'drizzle-orm';
import { FAIL, MANUAL, NO_REFERENCE } from '@/lib/checks/model';
import type { AppDb } from '@/lib/db/client';
import { reviews } from '@/lib/db/schema';
import { countOf, type StatusCounts } from './status-counts';
import type { Dashboard } from './types';

/** Non-overlapping health buckets over the per-handle status counts the tiles already use (no extra query). */
export function healthBuckets(byHandle: Map<string, StatusCounts>, isDoneHandle: (handle: string) => boolean): Dashboard['health'] {
  const out = { clean: 0, fail: 0, manual_only: 0, noref_only: 0 };
  for (const handle of byHandle.keys()) {
    if (isDoneHandle(handle)) out.clean += 1;
    else if (countOf(byHandle, handle, FAIL)) out.fail += 1;
    else if (countOf(byHandle, handle, MANUAL)) out.manual_only += 1;
    else if (countOf(byHandle, handle, NO_REFERENCE)) out.noref_only += 1;
    else out.clean += 1;
  }
  return out;
}

const REVIEW_STATUSES = { OK: 'ok', FIXED: 'fixed', NEEDS_FIX: 'needs_fix' } as const;

/** Review rows per status OK / FIXED / NEEDS_FIX (rows without one of these statuses are not counted). */
export function reviewCounts(db: Pick<AppDb, 'select'>): Dashboard['reviews'] {
  const out = { ok: 0, fixed: 0, needs_fix: 0 };
  const rows = db.select({ status: reviews.reviewStatus, n: sql<number>`count(*)` }).from(reviews)
    .where(inArray(reviews.reviewStatus, Object.keys(REVIEW_STATUSES))).groupBy(reviews.reviewStatus).all();
  for (const r of rows) out[REVIEW_STATUSES[r.status as keyof typeof REVIEW_STATUSES]] = r.n;
  return out;
}
