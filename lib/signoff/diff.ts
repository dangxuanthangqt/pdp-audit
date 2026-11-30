// Field-level change list of a re-opened Done product (Python `signoff.diff`), word for word:
// "price $19 → $24", "2 images replaced", "Cover changed", "Odoo recipient: – → Dad". Values compare with Python
// `==` (19 == 19.0, True == 1) and print with Python `str()` (19.0, "[{'sku': 'CP1', 'qty': 2}]"), so pass typed
// snapshots (snapshot.ts) to get Python's text for floats. Facts: signoff-diff-cases.json.

import { money } from '@/lib/checks/model';
import { PyFloat } from '@/lib/py-compat/py-float';
import { pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { ODOO_FIELDS, SITE_FIELDS, type Snapshot } from './snapshot';

const FIELD_LABELS: Readonly<Record<string, string>> = {
  title: 'title', price: 'price', compare_at_price: 'compare-at price', flash_sale: 'Flash Sale',
  description_text: 'description', cover_text: 'Cover', inside_text: 'Inside',
};

/** int / float / bool as one number (Python compares them by value), else undefined. */
function pyNumber(v: unknown): number | bigint | undefined {
  if (typeof v === 'number' || typeof v === 'bigint') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof PyFloat) return v.value;
  return undefined;
}

/** Python `a == b` for snapshot values: None, bool, int/float, str, lists and dicts. */
export function pyEquals(a: unknown, b: unknown): boolean {
  const na = pyNumber(a);
  const nb = pyNumber(b);
  if (na !== undefined || nb !== undefined) return na !== undefined && nb !== undefined && na == nb; // == : bigint vs number by value
  if (a === null || b === null || typeof a === 'string' || typeof b === 'string') return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => pyEquals(x, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object' && a && b) {
    const ka = Object.keys(a);
    const rb = b as Record<string, unknown>;
    return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && pyEquals((a as Record<string, unknown>)[k], rb[k]));
  }
  return a === b;
}

/** `_short(v, n)`: "–" for None / "", else `str(v)` cut to n code points with "…". */
export function shortValue(v: unknown, n = 60): string {
  const s = v === null || v === undefined || v === '' ? '–' : pyStr(v);
  const cps = Array.from(s);
  return cps.length <= n ? s : cps.slice(0, n - 1).join('') + '…';
}

const get = (d: Record<string, unknown>, k: string): unknown => (Object.hasOwn(d, k) ? (d[k] ?? null) : null);
const priceText = (v: unknown): string => {
  if (v === null || v === undefined) return money(null);
  if (typeof v === 'bigint') return money(Number(v));
  if (typeof v === 'number' || typeof v === 'string' || v instanceof PyFloat) return money(v);
  return money(String(v));
};

function imageChanges(a: unknown, b: unknown): string[] {
  const oldUrls = (pyTruthy(a) && Array.isArray(a) ? a : []) as unknown[];
  const newUrls = (pyTruthy(b) && Array.isArray(b) ? b : []) as unknown[];
  const removed = oldUrls.filter((u) => !newUrls.some((x) => pyEquals(x, u)));
  const added = newUrls.filter((u) => !oldUrls.some((x) => pyEquals(x, u)));
  const replaced = Math.min(removed.length, added.length);
  const parts: string[] = [];
  if (replaced) parts.push(`${replaced} image${replaced > 1 ? 's' : ''} replaced`);
  if (added.length > replaced) parts.push(`${added.length - replaced} image(s) added`);
  if (removed.length > replaced) parts.push(`${removed.length - replaced} image(s) removed`);
  if (!parts.length) parts.push('image order changed');
  return parts;
}

function siteChange(k: string, a: unknown, b: unknown): string[] {
  if (k === 'image_urls') return imageChanges(a, b);
  if (k === 'price' || k === 'compare_at_price') return [`${FIELD_LABELS[k]} ${priceText(a)} → ${priceText(b)}`];
  if (k === 'flash_sale') return [`Flash Sale ${pyTruthy(b) ? 'on' : 'off'}`];
  if (k === 'description_text' || k === 'cover_text' || k === 'inside_text') return [`${FIELD_LABELS[k]} changed`];
  return [`${FIELD_LABELS[k] ?? k} '${shortValue(a)}' → '${shortValue(b)}'`];
}

/** `signoff.diff(old, new)`: human-readable changes, site fields first, then Odoo fields. */
export function diff(old: Snapshot, next: Snapshot): string[] {
  const out: string[] = [];
  const o = old.site ?? {};
  const n = next.site ?? {};
  for (const k of SITE_FIELDS) {
    const a = get(o, k);
    const b = get(n, k);
    if (!pyEquals(a, b)) out.push(...siteChange(k, a, b));
  }
  const oo = old.odoo ?? {};
  const no = next.odoo ?? {};
  for (const k of ODOO_FIELDS) {
    const a = get(oo, k);
    const b = get(no, k);
    if (!pyEquals(a, b)) out.push(`Odoo ${k}: ${shortValue(a, 40)} → ${shortValue(b, 40)}`);
  }
  return out;
}
