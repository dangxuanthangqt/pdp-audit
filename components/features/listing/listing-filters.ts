// URL query <-> `Filters` of the read-model contract. Unknown or invalid values fall back to the default instead of
// failing the page (a bookmarked URL from an older build must still open).

import { AREAS, ITEM_LABEL } from '@/lib/domain/check-items';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import { Filters } from '@/lib/views/types';

export type SearchParamsInput = Record<string, string | string[] | undefined>;

export const DEFAULT_FILTERS: Filters = {
  issues: false, area: '', item: '', status: '', review: '', q: '', config: '', show_done: false, listing: '', page: 1,
};

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim();
const flag = (v: string): boolean => v === '1' || v === 'true';
const oneOf = <T extends string>(v: string, allowed: readonly T[]): T | '' => (allowed.includes(v as T) ? (v as T) : '');

export function parseListingFilters(sp: SearchParamsInput): Filters {
  const page = Number.parseInt(first(sp.page), 10);
  const candidate = {
    issues: flag(first(sp.issues)),
    area: oneOf(first(sp.area), Object.keys(AREAS) as (keyof typeof AREAS)[]),
    item: oneOf(first(sp.item), Object.keys(ITEM_LABEL)),
    status: oneOf(first(sp.status), STATUSES),
    review: oneOf(first(sp.review), [...REVIEW_STATUSES, 'blank'] as const),
    q: first(sp.q),
    config: first(sp.config),
    show_done: flag(first(sp.show_done)),
    listing: oneOf(first(sp.listing), ['grid_only', 'shopify_only'] as const),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
  return Filters.parse(candidate);
}

/** The query string that reproduces `filters` (defaults left out), for the Excel link and the pager. */
export function filtersToQuery(filters: Filters, override: Partial<Filters> = {}): string {
  const f = { ...filters, ...override };
  const out = new URLSearchParams();
  if (f.issues) out.set('issues', '1');
  for (const key of ['area', 'item', 'status', 'review', 'q', 'config', 'listing'] as const) {
    if (f[key]) out.set(key, f[key]);
  }
  if (f.show_done) out.set('show_done', '1');
  if (f.page > 1) out.set('page', String(f.page));
  return out.toString();
}
