// Done fingerprint, byte-identical to Python `signoff.fingerprint`:
//   sha256(json.dumps(snap, sort_keys=True, ensure_ascii=False, default=str).encode())
// and the stored snapshot text `json.dumps(snap, ensure_ascii=False, default=str)` (signoffs.snapshot, key order kept).
// Pass a typed snapshot (snapshot.ts `typeSnapshot`): Python floats as PyFloat. Facts: signoff-fingerprints.jsonl.

import { createHash } from 'node:crypto';
import { nowIso } from '@/lib/db/time';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import type { Snapshot } from './snapshot';

/**
 * Python `default=str` for a value json cannot encode. A JS Date is a Python naive datetime in local time
 * (`PDP_TIMEZONE`, as lib/db/time.ts): `str(datetime)` = "YYYY-MM-DD HH:MM:SS", plus ".ffffff" when it has a
 * fraction. Any other object gives `String(v)`: an object standing for a Python date / Decimal carries its Python
 * `str()` in `toString()`.
 */
export function pyDefaultStr(v: unknown): string {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) throw new TypeError('Invalid Date cannot be written as a Python datetime');
    const ms = v.getMilliseconds();
    return nowIso(v).replace('T', ' ') + (ms ? `.${String(ms * 1000).padStart(6, '0')}` : '');
  }
  return String(v);
}

const DUMPS = { ensureAscii: false, default: pyDefaultStr } as const;

/** The exact text Python hashes. */
export const fingerprintText = (snap: Snapshot): string => pyJsonDumps(snap, { ...DUMPS, sortKeys: true });

/** `signoff.fingerprint(snap)`: sha256 hex of the UTF-8 text. */
export const fingerprint = (snap: Snapshot): string => createHash('sha256').update(fingerprintText(snap), 'utf8').digest('hex');

/** The `signoffs.snapshot` column text (not key-sorted: site then odoo, fields in SITE_FIELDS / ODOO_FIELDS order). */
export const storedSnapshotText = (snap: Snapshot): string => pyJsonDumps(snap, DUMPS);
