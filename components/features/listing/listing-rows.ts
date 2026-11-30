// The product listing (collection and season pages) is one flat, virtualised table: a header row per product, then its
// check rows, with the passing ones folded into one summary row. Flattening is pure so it can be measured and tested.

import type { ProductRow, ProductView } from '@/lib/views/types';

export type ListingRow =
  | { kind: 'product'; id: string; product: ProductView }
  | { kind: 'check'; id: string; product: ProductView; row: ProductRow }
  | { kind: 'summary'; id: string; product: ProductView; count: number; expanded: boolean };

export const productRowId = (handle: string): string => `p:${handle}`;
export const checkRowId = (handle: string, item: string): string => `c:${handle}:${item}`;
export const summaryRowId = (handle: string): string => `s:${handle}`;
/** Stable identity for DataTable (selection and measured heights depend on it). Module-level on purpose. */
export const getListingRowId = (row: ListingRow): string => row.id;

/** PASS and SKIPPED are the "nothing to do" results that fold away. */
export const isQuietStatus = (status: string): boolean => status === 'PASS' || status === 'SKIPPED';

export interface FlattenOptions {
  /** Fold passing rows into one line per product (default on, as in the Python UI). */
  collapse: boolean;
  /** Products whose folded rows are shown. */
  expanded: ReadonlySet<string>;
  /** Products already marked Done in this session and not shown while "Hiện sản phẩm đã Done" is off. */
  hidden: ReadonlySet<string>;
}

/** Rows shown for a product: the listing's scope (`shown_rows`) when it set one, else every check. */
export const rowsOf = (product: ProductView): readonly ProductRow[] => product.shown_rows ?? product.rows;

export function flattenListing(products: readonly ProductView[], { collapse, expanded, hidden }: FlattenOptions): ListingRow[] {
  const out: ListingRow[] = [];
  for (const product of products) {
    if (hidden.has(product.handle)) continue;
    out.push({ kind: 'product', id: productRowId(product.handle), product });
    const rows = rowsOf(product);
    const quiet = collapse ? rows.filter((r) => isQuietStatus(r.status)).length : 0;
    const open = expanded.has(product.handle);
    if (quiet > 0) out.push({ kind: 'summary', id: summaryRowId(product.handle), product, count: quiet, expanded: open });
    for (const row of rows) {
      if (collapse && !open && isQuietStatus(row.status)) continue;
      out.push({ kind: 'check', id: checkRowId(product.handle, row.item), product, row });
    }
  }
  return out;
}

/** What a selection holds: check rows (review actions) and product rows (Done). Summary rows never count. */
export function partitionSelection(selectedIds: readonly string[], rows: readonly ListingRow[]) {
  const wanted = new Set(selectedIds);
  const checks: Extract<ListingRow, { kind: 'check' }>[] = [];
  const products: Extract<ListingRow, { kind: 'product' }>[] = [];
  for (const row of rows) {
    if (!wanted.has(row.id)) continue;
    if (row.kind === 'check') checks.push(row);
    else if (row.kind === 'product') products.push(row);
  }
  return { checks, products };
}
