// Image-vs-description results go stale when the product content they looked at changes (Python
// `checks/image_desc.py` content_fingerprint / stored_result / is_stale / needs_check). The fingerprint is
// sha256(json.dumps(snap, sort_keys=True, ensure_ascii=False))[:16] over title, description, Cover/Inside, image
// URLs and the Odoo configuration; 742/742 stored Python fingerprints reproduce (tests/unit/signoff-extra).

import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { imageChecks } from '@/lib/db/schema';
import type { CheckProduct } from '@/lib/domain/product';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';

/** A stored image check result (the JSON the Python tool wrote), with `checked_at` defaulted from the column. */
export type StoredImageResult = Record<string, unknown> & {
  status?: string; summary?: string; fingerprint?: string; checked_at?: string | null; checks?: unknown;
};

const orNull = (v: unknown): unknown => (v === undefined ? null : v);

/**
 * Fingerprints memoised by a native digest of the same snapshot: building the Python-compatible text is ~10x slower
 * than JSON.stringify + sha256, and a listing fingerprints every image-checked product on each render. Equal
 * JSON.stringify text means equal values, hence equal Python text and fingerprint. Bounded: cleared when full.
 */
const FINGERPRINTS = new Map<string, string>();
const MAX_FINGERPRINTS = 50_000;

/** `content_fingerprint(prod)`: 16 hex characters. */
export function contentFingerprint(prod: CheckProduct): string {
  const snap = {
    title: orNull(prod.title), description_text: orNull(prod.description_text), cover_text: orNull(prod.cover_text),
    inside_text: orNull(prod.inside_text), image_urls: [...(prod.image_urls ?? [])],
    configuration: orNull(prod.odoo?.product_configuration),
  };
  const memoKey = createHash('sha256').update(JSON.stringify(snap), 'utf8').digest('base64');
  const known = FINGERPRINTS.get(memoKey);
  if (known !== undefined) return known;
  const text = pyJsonDumps(snap, { sortKeys: true, ensureAscii: false });
  const fp = createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
  if (FINGERPRINTS.size >= MAX_FINGERPRINTS) FINGERPRINTS.clear();
  FINGERPRINTS.set(memoKey, fp);
  return fp;
}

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
