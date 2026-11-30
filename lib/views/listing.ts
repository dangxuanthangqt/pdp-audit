// Filtering, paging and counts shared by the collection and season pages (Python `views._scope`, `_matches`,
// `_listing`, `_all_pass`). The filters and counts run on any product shape that has the fields they read (a cheap
// `ProductCore` or a full `ProductView`); full views are built only for the products of the current page (W2).

import { casefold } from '@/lib/py-compat/casefold';
import { pySorted } from '@/lib/py-compat/sorting';
import { isIssueStatus, PAGE_SIZE } from './items';
import type { Filters, ProductRow, ProductView } from './types';

/** The row fields the filters read. */
export type FilterRow = Pick<ProductRow, 'item' | 'area' | 'status' | 'review_status'>;

/** The product fields `_matches`, `_all_pass` and `_listing` read; `done` is truthy for an active Done. */
export interface ListingCandidate {
  handle: string;
  sku: string;
  key: string;
  title: string;
  configuration: string;
  membership: ProductView['membership'];
  done: unknown;
  rows: readonly FilterRow[];
}

/** `_scope(rows, f)`: the rows of the selected item, else of the selected area, else all. */
export function scopeRows<R extends FilterRow>(rows: readonly R[], f: Filters): R[] {
  if (f.item) return rows.filter((r) => r.item === f.item);
  if (f.area) return rows.filter((r) => r.area === f.area);
  return [...rows];
}

/** `_matches(p, f)`: whether a product is shown under the filters. */
export function matchesFilters(p: ListingCandidate, f: Filters): boolean {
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
export const isAllPass = (p: { rows: readonly FilterRow[] }): boolean => !p.rows.some((r) => isIssueStatus(r.status) || r.review_status === 'NEEDS_FIX');

export interface ListingPart {
  total: number; done: number; with_issues: number; shown_count: number; products: ProductView[]; page: number;
  pages: number; configs: string[]; all_pass_keys: string[]; grid_only: number; shopify_only: number;
}

/**
 * `_listing(products, f)` over candidates; `views` builds the full product views of the products on the page (in one
 * batch, same order). Shown products get `shown_rows` (their rows in the current scope) only when an area / item filter
 * narrows them: without one it would repeat `rows` (read `shown_rows ?? rows`).
 */
export function listingOf<C extends ListingCandidate>(
  cands: readonly C[], f: Filters, views: (page: C[]) => ProductView[], pageSize = PAGE_SIZE,
): ListingPart {
  const shown = cands.filter((p) => matchesFilters(p, f));
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const page = Math.min(f.page, pages);
  const narrowed = Boolean(f.item || f.area);
  const products = views(shown.slice((page - 1) * pageSize, page * pageSize));
  if (narrowed) for (const v of products) v.shown_rows = scopeRows(v.rows, f);
  return {
    total: cands.length,
    done: cands.filter((p) => p.done).length,
    with_issues: cands.filter((p) => !p.done && p.rows.some((r) => isIssueStatus(r.status))).length,
    shown_count: shown.length,
    products,
    page, pages,
    configs: pySorted(new Set(cands.map((p) => p.configuration).filter(Boolean))),
    all_pass_keys: cands.filter((p) => !p.done && isAllPass(p)).map((p) => p.key),
    grid_only: cands.filter((p) => p.membership === 'grid_only').length,
    shopify_only: cands.filter((p) => p.membership === 'shopify_only').length,
  };
}

/** `_listing(products, f)` over full product views. */
export const listing = (products: ProductView[], f: Filters, pageSize = PAGE_SIZE): ListingPart => listingOf(products, f, (page) => page, pageSize);
