// Filtering, paging and counts shared by the collection and season pages (Python `views._scope`, `_matches`,
// `_listing`, `_all_pass`).

import { casefold } from '@/lib/py-compat/casefold';
import { pySorted } from '@/lib/py-compat/sorting';
import { isIssueStatus, PAGE_SIZE } from './items';
import type { Filters, ProductRow, ProductView } from './types';

/** `_scope(rows, f)`: the rows of the selected item, else of the selected area, else all. */
export function scopeRows(rows: ProductRow[], f: Filters): ProductRow[] {
  if (f.item) return rows.filter((r) => r.item === f.item);
  if (f.area) return rows.filter((r) => r.area === f.area);
  return rows;
}

/** `_matches(p, f)`: whether a product is shown under the filters. */
export function matchesFilters(p: ProductView, f: Filters): boolean {
  if (p.done && !f.show_done) return false;
  if (f.q) {
    const q = casefold(f.q);
    if (!casefold(p.sku).includes(q) && !casefold(p.title).includes(q)) return false;
  }
  if (f.config && p.configuration !== f.config) return false;
  if (f.listing && (p.membership ?? '') !== f.listing) return false;
  const scope = scopeRows(p.rows, f);
  if (f.issues && !scope.some((r) => isIssueStatus(r.status))) return false;
  if (f.status && !scope.some((r) => r.status === f.status)) return false;
  if (f.review === 'blank' && !scope.some((r) => isIssueStatus(r.status) && !r.review_status)) return false;
  if (f.review && f.review !== 'blank' && !scope.some((r) => r.review_status === f.review)) return false;
  return true;
}

/** `_all_pass(p)`: eligible for "Mark all PASS products done": no FAIL / MANUAL / NO_REFERENCE, no "Needs fix". */
export const isAllPass = (p: ProductView): boolean => !p.rows.some((r) => isIssueStatus(r.status) || r.review_status === 'NEEDS_FIX');

export interface ListingPart {
  total: number; done: number; with_issues: number; shown_count: number; products: ProductView[]; page: number;
  pages: number; configs: string[]; all_pass_keys: string[]; grid_only: number; shopify_only: number;
}

/** `_listing(products, f)`: shown products get `shown_rows` (the rows in the current scope). */
export function listing(products: ProductView[], f: Filters, pageSize = PAGE_SIZE): ListingPart {
  const shown = products.filter((p) => matchesFilters(p, f));
  for (const p of shown) p.shown_rows = scopeRows(p.rows, f);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const page = Math.min(f.page, pages);
  return {
    total: products.length,
    done: products.filter((p) => p.done).length,
    with_issues: products.filter((p) => !p.done && p.rows.some((r) => isIssueStatus(r.status))).length,
    shown_count: shown.length,
    products: shown.slice((page - 1) * pageSize, page * pageSize),
    page, pages,
    configs: pySorted(new Set(products.map((p) => p.configuration).filter(Boolean))),
    all_pass_keys: products.filter((p) => !p.done && isAllPass(p)).map((p) => p.key),
    grid_only: products.filter((p) => p.membership === 'grid_only').length,
    shopify_only: products.filter((p) => p.membership === 'shopify_only').length,
  };
}
