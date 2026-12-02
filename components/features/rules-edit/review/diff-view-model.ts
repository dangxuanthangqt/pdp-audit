// The numbers, names and value texts of the difference block (pure). Counts are of UNITS (a product type or a shared
// setting), never of leaves: the leaf count sits beside each unit.

import type { UnitDiff } from './draft-api-types';

const PRODUCT_TYPES = 'product-types/';

export interface DiffSummary {
  added: number;
  changed: number;
  removed: number;
  total: number;
  /** Slugs of the product types the change deletes, in the file's order. */
  removedProductTypes: string[];
}

export const productTypeSlugOf = (unit: string): string | null => (unit.startsWith(PRODUCT_TYPES) ? unit.slice(PRODUCT_TYPES.length) : null);

export function summarizeDiff(diff: readonly UnitDiff[]): DiffSummary {
  const count = (change: UnitDiff['change']) => diff.filter((u) => u.change === change).length;
  const removedProductTypes = diff.flatMap((u) => (u.change === 'removed' ? [productTypeSlugOf(u.unit)] : [])).filter((s): s is string => s !== null);
  return { added: count('added'), changed: count('changed'), removed: count('removed'), total: diff.length, removedProductTypes };
}

/** A stored value as written, readable; null = the value is absent (the caller words it), `null` itself is the text "null". */
export function diffValueText(value: unknown): string | null {
  return value === undefined ? null : JSON.stringify(value, null, 2);
}
