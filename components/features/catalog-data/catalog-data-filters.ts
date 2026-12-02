import type { SearchParamsInput } from '@/components/features/listing/listing-filters';
import { casefold } from '@/lib/py-compat/casefold';
import type { CatalogRow } from './load-catalog-data';

export interface CatalogDataFilters {
  q: string;
  type: string;
  availableOnly: boolean;
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim();

export function parseCatalogDataFilters(sp: SearchParamsInput): CatalogDataFilters {
  return { q: first(sp.q), type: first(sp.type), availableOnly: first(sp.available) === '1' };
}

/** Search matches title, SKU or handle, ignoring case. The filters live in the URL, so the page filters the rows. */
export function filterCatalogRows(rows: readonly CatalogRow[], f: CatalogDataFilters): CatalogRow[] {
  const q = casefold(f.q);
  return rows.filter(
    (r) =>
      (!f.availableOnly || r.available === true) &&
      (!f.type || r.product_type === f.type) &&
      (!q || casefold(`${r.title ?? ''} ${r.sku ?? ''} ${r.handle}`).includes(q)),
  );
}

/** The distinct Shopify product types of the rows, sorted, for the filter list. */
export const catalogTypes = (rows: readonly CatalogRow[]): string[] =>
  [...new Set(rows.map((r) => r.product_type).filter((t): t is string => Boolean(t)))].sort((a, b) => a.localeCompare(b));
