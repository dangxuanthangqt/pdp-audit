// Duplicating a profile (`/rules/product-types/new?from=<code>`): the values are copied, "who decided" is not (a decision
// is a statement about the original value by a person), and the configuration is emptied for the new name to be typed.

import type { ProductType } from '@/lib/rules/standard/schemas-product-type';

function withoutDecisions(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutDecisions);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'decision').map(([key, v]) => [key, withoutDecisions(v)]));
}

/** A copy of `value` without any `decision` (at any depth) and with an empty configuration; `value` itself is not touched. */
export function duplicateOf(value: ProductType): ProductType {
  return { ...(withoutDecisions(value) as ProductType), configuration: '' };
}

/** What a blank add page starts from when it must carry a configuration (the Odoo value flow): audited, no group, nothing else. */
export function blankProfile(configuration: string): ProductType {
  return { configuration, group: '', audited: true } as unknown as ProductType;
}
