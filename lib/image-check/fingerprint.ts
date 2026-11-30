// The content an image check looked at (Python `checks/image_desc.py` content_fingerprint): sha256 of
// json.dumps({title, description_text, cover_text, inside_text, image_urls, configuration}, sort_keys=True,
// ensure_ascii=False), first 16 hex characters. One character of difference sends every stored result back to PENDING,
// so this is the only implementation: the manifest, the import, the staleness rule and the migration all call it.
// 742/742 fingerprints stored by Python reproduce (tests/unit/signoff-extra/python-db-fingerprints.test.ts).

import { createHash } from 'node:crypto';
import type { CheckProduct } from '@/lib/domain/product';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';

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
