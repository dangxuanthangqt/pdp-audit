/**
 * Filter state <-> URL query. Filters live in the URL so views are shareable, survive reload and
 * restore on Back. Pure functions here; the router glue is `useUrlFilters` (lib/ui/use-url-filters.ts).
 */

export type FilterFieldType = 'search' | 'select' | 'toggle';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterField {
  /** Query-string key. */
  key: string;
  /** Visible label (Vietnamese). */
  label: string;
  type: FilterFieldType;
  options?: readonly FilterOption[];
  placeholder?: string;
  /** `select` only: render the searchable Combobox instead of a native select. For long or data-driven lists. */
  searchable?: boolean;
}

/** A `toggle` field is on as "1" and absent when off. */
export const TOGGLE_ON = '1';

export type FilterValues = Record<string, string>;

/** Read the declared fields from a query string. Unknown keys and, for selects, unknown values are dropped. */
export function parseFilters(params: URLSearchParams, fields: readonly FilterField[]): FilterValues {
  const out: FilterValues = {};
  for (const field of fields) {
    const raw = params.get(field.key);
    if (raw === null || raw === '') continue;
    if (field.type === 'select' && !field.options?.some((o) => o.value === raw)) continue;
    if (field.type === 'toggle' && raw !== TOGGLE_ON) continue;
    out[field.key] = raw;
  }
  return out;
}

/**
 * Apply a filter patch to an existing query string: empty value removes the key, `page` is reset
 * (a new filter invalidates the old page), and keys the filter bar does not own are preserved.
 */
export function buildQuery(current: URLSearchParams, patch: FilterValues): string {
  const next = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(patch)) {
    if (value === '') next.delete(key);
    else next.set(key, value);
  }
  next.delete('page');
  return next.toString();
}

export function hrefWithQuery(pathname: string, query: string): string {
  return query ? `${pathname}?${query}` : pathname;
}
