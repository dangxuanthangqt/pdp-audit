// Image-vs-description results go stale when the product content they looked at changes (Python
// `checks/image_desc.py` stored_result / is_stale / needs_check). The fingerprint itself lives in
// lib/image-check/fingerprint.ts (one implementation; re-exported here for the phase 06 callers).

import { eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { imageChecks } from '@/lib/db/schema';
import type { CheckProduct } from '@/lib/domain/product';
import { contentFingerprint } from '@/lib/image-check/fingerprint';

export { contentFingerprint };

/** A stored image check result (the JSON the Python tool wrote), with `checked_at` defaulted from the column. */
export type StoredImageResult = Record<string, unknown> & {
  status?: string; summary?: string; fingerprint?: string; checked_at?: string | null; checks?: unknown;
};

/** The stored result from the `image_checks` columns: parsed JSON (a non-object counts as `{}`), `checked_at` defaulted. */
export function imageResultFromColumns(result: unknown, fingerprintColumn: string | null, checkedAt: string | null): StoredImageResult {
  const res: StoredImageResult = result !== null && typeof result === 'object' && !Array.isArray(result) ? { ...(result as object) } : {};
  if (!('checked_at' in res)) res.checked_at = checkedAt;
  if (!res.fingerprint && fingerprintColumn) res.fingerprint = fingerprintColumn;
  return res;
}

/** `stored_result(conn, handle)`: the parsed result, or null when the product was never image-checked. */
export function storedImageResult(db: Pick<AppDb, 'select'>, handle: string): StoredImageResult | null {
  const r = db.select({ result: imageChecks.result, fingerprint: imageChecks.fingerprint, checkedAt: imageChecks.checkedAt })
    .from(imageChecks).where(eq(imageChecks.handle, handle)).get();
  return r ? imageResultFromColumns(r.result, r.fingerprint, r.checkedAt) : null;
}

/** `is_stale(res, prod)`: the content changed since the check (results without a fingerprint never go stale). */
export function isImageStale(res: StoredImageResult | null, prod: CheckProduct | null): boolean {
  if (!res || !prod || !res.fingerprint) return false;
  return res.fingerprint !== contentFingerprint(prod);
}

/** `needs_check(conn, prod)`: never checked, or checked on content that has changed since. */
export function imageNeedsCheck(db: Pick<AppDb, 'select'>, prod: CheckProduct): boolean {
  const res = storedImageResult(db, prod.handle);
  return res === null || isImageStale(res, prod);
}
