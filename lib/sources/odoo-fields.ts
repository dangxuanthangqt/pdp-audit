// Interpretation of Odoo fields shared by the data layer and the checks (Python `audit/odoo_fields.py`, 1:1).
// The two constant sets live in lib/domain (phase 02) and are re-exported here so callers have one import.

import { NOT_SET_VALUES } from '@/lib/domain/odoo-product';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { SKIP_CONFIGURATIONS } from '@/lib/domain/skip-configurations';
import { pyStr } from '@/lib/py-compat/py-repr';
import { pyStrip } from '@/lib/py-compat/str-methods';

export { NOT_SET_VALUES, SKIP_CONFIGURATIONS };

/** `v in NOT_SET_VALUES` for a value Python compares against the set `{None, "", "Not Applicable", …}`. */
export const isNotSetValue = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && NOT_SET_VALUES.has(v));

/** Python truthiness of `str(p.get(k) or "")` callers: None / "" / 0 / False / empty containers are falsy. */
function orEmptyStr(v: unknown): string {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return '';
  if (Array.isArray(v) && v.length === 0) return '';
  if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 0) return '';
  return pyStr(v);
}

/** Active in Shopify and published on the Online Store channel. */
export function isActiveOnline(p: OdooProduct): boolean {
  return pyStrip(orEmptyStr(p.shopify_status)) === 'Active' && orEmptyStr(p.sales_channels).includes('Online Store');
}

/**
 * The license property from x_taxonomy_license, or null for non-licensed products.
 *
 * Vi (2026-11-12): x_taxonomy_license is the only source. lp_licensed_product is also ticked for royalty partnerships
 * (e.g. every Plushpop), so it must not be used to decide license pricing.
 */
export function licenseName(p: OdooProduct): string | null {
  const v: unknown = p.license_name;
  if (v === null || v === undefined) return null;
  const s = pyStrip(pyStr(v));
  return NOT_SET_VALUES.has(s) ? null : s;
}

export const isLicensed = (p: OdooProduct): boolean => licenseName(p) !== null;
