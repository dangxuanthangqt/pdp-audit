// Done snapshot (Python `signoff.snapshot`): every field the checks read, from the storefront (`site`) and the Odoo
// export (`odoo`). A product signed off as Done keeps this snapshot; a later scan that finds a different fingerprint
// re-opens it with a field-level diff (diff.ts).
//
// Python int vs float: Python hashes `json.dumps(snapshot)`, where `products.price` / `compare_at_price` are REAL
// (always `19.0`) and the Odoo numbers keep the type the loader gave them (`odoo_products.data_types`). `snapshot()`
// returns plain JS values (the read side compares them); `typeSnapshot()` re-attaches the Python types before
// anything is hashed, stored or rendered as text. A numeric Odoo field without a recorded type is refused
// (UntypedOdooNumberError): guessing "int by value" would silently re-open products.

import type { CheckProduct } from '@/lib/domain/product';
import { PyFloat } from '@/lib/py-compat/py-float';
import { applyPyTypes, UntypedNumberError, type PythonTypes } from '@/lib/py-compat/py-types';
import { pyTruthy } from '@/lib/py-compat/py-repr';

export const SITE_FIELDS = [
  'title', 'price', 'compare_at_price', 'flash_sale', 'description_text', 'cover_text', 'inside_text', 'image_urls',
] as const;
export const ODOO_FIELDS = [
  'product_configuration', 'product_type', 'license_name', 'license_brand', 'unit_count', 'recipient', 'occasion',
  'front_end_name', 'retail_price', 'compare_at_price', 'original_msrp', 'components',
] as const;
/** Site columns that are SQLite REAL, i.e. Python floats whatever their value. */
const REAL_SITE_FIELDS = ['price', 'compare_at_price'] as const;

/** `signoff.snapshot(prod)`: `{site, odoo}`, keys in Python insertion order (the stored text is not key-sorted). */
export interface Snapshot {
  site: Record<string, unknown>;
  odoo: Record<string, unknown>;
}

/** Python `d.get(k)`: the value, or None when the key is missing. */
function pyGet(d: object | null | undefined, k: string): unknown {
  if (!d || !Object.hasOwn(d, k)) return null;
  return (d as Record<string, unknown>)[k] ?? null;
}

/** `signoff.snapshot(prod)` with plain JS values. `odoo = prod.get("odoo") or {}` gives all-None Odoo fields. */
export function snapshot(prod: CheckProduct): Snapshot {
  const site: Record<string, unknown> = {};
  for (const k of SITE_FIELDS) site[k] = pyGet(prod, k);
  if (site.flash_sale !== null) site.flash_sale = pyTruthy(site.flash_sale);
  const odoo: Record<string, unknown> = {};
  for (const k of ODOO_FIELDS) odoo[k] = pyGet(prod.odoo, k);
  return { site, odoo };
}

/** A numeric Odoo field has no entry in `odoo_products.data_types`: the Python type (int/float) is unknown. */
export class UntypedOdooNumberError extends Error {
  constructor(readonly sku: string | null, readonly path: string) {
    super(
      `Odoo record ${sku ?? '(no SKU)'} has no Python type for "${path}", so its Done fingerprint cannot match the ` +
        'Python tool. Reload the Odoo export (or re-run the migration) so odoo_products.data_types is filled.',
    );
    this.name = 'UntypedOdooNumberError';
  }
}

/**
 * The snapshot with Python types re-attached: REAL site prices as PyFloat, every Odoo number typed from
 * `odooTypes` (paths relative to the Odoo record, e.g. `retail_price`, `components[0].qty`). Values that are already
 * PyFloat / bigint are kept. Throws UntypedOdooNumberError when an Odoo number has no recorded type.
 */
export function typeSnapshot(snap: Snapshot, odooTypes: PythonTypes, sku: string | null = null): Snapshot {
  const site = { ...snap.site };
  for (const k of REAL_SITE_FIELDS) {
    const v = site[k];
    if (typeof v === 'number') site[k] = new PyFloat(v);
  }
  const odoo: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(snap.odoo)) {
    try {
      odoo[k] = applyPyTypes(v, odooTypes, k);
    } catch (err) {
      if (err instanceof UntypedNumberError) throw new UntypedOdooNumberError(sku, err.path);
      throw err;
    }
  }
  return { site, odoo };
}

/**
 * Python `json.loads` of a stored snapshot / JSON text, keeping what JSON.parse loses: a number written with "." or an
 * exponent becomes PyFloat (`19.0`), an integer beyond 2^53 a bigint. `NaN` / `Infinity` (Python extensions) are
 * not JSON: such text throws SyntaxError, like any other invalid text.
 */
export function parsePyJson(text: string): unknown {
  return JSON.parse(text, (_k, v: unknown, ctx?: { source?: string }) => {
    if (typeof v !== 'number') return v;
    const src = ctx?.source ?? '';
    if (/[.eE]/.test(src)) return new PyFloat(v);
    return Number.isSafeInteger(v) || !/^-?\d+$/.test(src) ? v : BigInt(src);
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** A stored `signoffs.snapshot` text as a Snapshot (Python `json.loads(r["snapshot"] or "{}")`); missing parts are `{}`. */
export function parseStoredSnapshot(text: string | null): Snapshot {
  const parsed = parsePyJson(text || '{}');
  if (!isRecord(parsed)) return { site: {}, odoo: {} };
  return { site: isRecord(parsed.site) ? parsed.site : {}, odoo: isRecord(parsed.odoo) ? parsed.odoo : {} };
}
