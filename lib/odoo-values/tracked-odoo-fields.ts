// The Odoo taxonomy fields whose values are watched after each Odoo load (plan 261201-1055 phase 07), and how a
// value of each one is compared with what the current rules know. The "known" sets are derived from the rules at the
// time of comparison (known-odoo-values.ts), never stored: a value acknowledged in `odoo_known_values` (baseline or
// developer) is known too.
//
//   field                   known from the rules                               compare
//   product_configuration   a product type's configuration (the 6 not audited too)  exact
//   recipient               a recipient of shared/recipients                    casefold (as spelling-recipient.ts)
//   occasion                shared/seasons occasions + excluded                 exact
//   license_name, shopify_status, sales_channels (split on commas), category, product_type: only baseline / acknowledged
//
// A value Odoo means as "not set" (isNotSetValue: '', 'Not Applicable', 'Not Set', 'False', 'None', '-') is never a value.

import { isNotSetValue } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import { pyStrip } from '@/lib/py-compat/str-methods';

export const TRACKED_ODOO_FIELDS = [
  'product_configuration',
  'recipient',
  'occasion',
  'license_name',
  'shopify_status',
  'sales_channels',
  'category',
  'product_type',
] as const;

export type TrackedOdooField = (typeof TRACKED_ODOO_FIELDS)[number];

/** Where the rules know values of a field from (null: only baseline / acknowledged). */
export type KnownFrom = 'product-types' | 'recipients' | 'seasons' | null;

export interface TrackedFieldRule {
  readonly knownFrom: KnownFrom;
  readonly compare: 'exact' | 'casefold';
  /** One Odoo cell holds several values separated by commas. */
  readonly split: boolean;
}

export const TRACKED_FIELD_RULES: Readonly<Record<TrackedOdooField, TrackedFieldRule>> = {
  product_configuration: { knownFrom: 'product-types', compare: 'exact', split: false },
  recipient: { knownFrom: 'recipients', compare: 'casefold', split: false },
  occasion: { knownFrom: 'seasons', compare: 'exact', split: false },
  license_name: { knownFrom: null, compare: 'exact', split: false },
  shopify_status: { knownFrom: null, compare: 'exact', split: false },
  sales_channels: { knownFrom: null, compare: 'exact', split: true },
  category: { knownFrom: null, compare: 'exact', split: false },
  product_type: { knownFrom: null, compare: 'exact', split: false },
};

export const isTrackedOdooField = (field: string): field is TrackedOdooField => (TRACKED_ODOO_FIELDS as readonly string[]).includes(field);

/** Position of a field in TRACKED_ODOO_FIELDS (the order every list of values uses). */
export const trackedFieldOrder = (field: string): number => (TRACKED_ODOO_FIELDS as readonly string[]).indexOf(field);

/**
 * The distinct values one product holds in `field`, in cell order: stripped (Python `_clean` strips every text at load,
 * audit/fetch/odoo.py, and the recipient check strips again, so a stored value is already stripped: a no-op there),
 * not-set values left out, `sales_channels` split on commas.
 */
export function fieldValues(field: TrackedOdooField, raw: unknown): string[] {
  if (isNotSetValue(raw)) return [];
  const text = pyStrip(typeof raw === 'string' ? raw : pyStr(raw));
  const parts = TRACKED_FIELD_RULES[field].split ? text.split(',').map((p) => pyStrip(p)) : [text];
  return [...new Set(parts.filter((p) => !isNotSetValue(p)))];
}
