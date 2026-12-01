// Slug of a product type: the unit key `product-types/<slug>`, the UNIQUE `slug` column (phase 03) and the page anchor
// (phase 07). Derived from the Odoo configuration name, never stored separately from it.

import { comparePyStr } from '@/lib/py-compat/sorting';

/**
 * Lower case, `&` → `and`, accents dropped (NFD, é → e), every other run of characters outside a-z 0-9 → one `-`, no
 * `-` at either end. `Lovepop & Sentiment Card` → `lovepop-and-sentiment-card`, `Other (Do Not Use)` →
 * `other-do-not-use`. No compatibility fold (NFKD would turn ™ into "tm"): ™ ® ² and letters without an accent
 * decomposition (Đ, 北) are separators. Empty when nothing is left (the schema rejects that configuration).
 * The slug is stored for good (unit key, UNIQUE column, history paths): the 72 real ones are pinned by a test.
 */
export function productTypeSlug(configuration: string): string {
  return configuration
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Order of product types everywhere (compile, database reads, export): slug by code unit, not by locale. */
export const compareSlugs = (a: string, b: string): number => comparePyStr(a, b);
