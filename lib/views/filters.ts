// URL filters of the collection and season pages (Python `views.Filters`): parsing a query falls back to the
// default for every unknown value, and `filtersToQuery` leaves the defaults out.

import { REVIEW_STATUSES } from '@/lib/checks/model';
import { AREAS, ITEM_LABEL } from '@/lib/domain/check-items';
import { pyStrip } from '@/lib/py-compat/str-methods';
import type { Filters } from './types';
import { MEMBERSHIP_NOTES, STATUSES } from './items';

export const DEFAULT_FILTERS: Readonly<Filters> = Object.freeze({
  issues: false, area: '', item: '', status: '', review: '', q: '', config: '', show_done: false, listing: '', page: 1,
});

/** Field order of the Python dataclass (query string order). */
const FIELDS = ['issues', 'area', 'item', 'status', 'review', 'q', 'config', 'show_done', 'listing', 'page'] as const;
const MAX_PAGE = 1_000_000;
const TRUE_VALUES = new Set(['1', 'on', 'true']);

type QueryInput = URLSearchParams | Record<string, string | string[] | undefined>;

/** `qp.get(k)`: the last value of a repeated key, "" when absent, stripped. */
function getter(qp: QueryInput): (k: string) => string {
  return (k) => {
    const v = qp instanceof URLSearchParams ? qp.getAll(k).at(-1) : qp[k];
    const last = Array.isArray(v) ? v.at(-1) : v;
    return pyStrip(last ?? '');
  };
}

const oneOf = <T extends string>(v: string, allowed: readonly T[]): T | '' => ((allowed as readonly string[]).includes(v) ? (v as T) : '');

/** `Filters.from_query(qp)`. */
export function filtersFromQuery(qp: QueryInput): Filters {
  const g = getter(qp);
  const page = g('page');
  const n = /^[0-9]+$/.test(page) ? Number(page) : 0;
  return {
    issues: TRUE_VALUES.has(g('issues')),
    area: oneOf(g('area'), Object.keys(AREAS) as (keyof typeof AREAS)[]),
    item: oneOf(g('item'), Object.keys(ITEM_LABEL)),
    status: oneOf(g('status'), STATUSES),
    review: oneOf(g('review'), ['blank', ...REVIEW_STATUSES] as const),
    q: g('q'),
    config: g('config'),
    show_done: TRUE_VALUES.has(g('show_done')),
    listing: oneOf(g('listing'), Object.keys(MEMBERSHIP_NOTES) as ('grid_only' | 'shopify_only')[]),
    page: n > 0 ? Math.min(n, MAX_PAGE) : 1,
  };
}

/** `Filters.query(**override)`: url-encoded, empty / false / page 1 left out, true written as "1". */
export function filtersToQuery(f: Filters, override: Partial<Filters> = {}): string {
  const d: Filters = { ...f, ...override };
  const out = new URLSearchParams();
  for (const k of FIELDS) {
    const v = d[k];
    if (v === '' || v === false || v === null || v === undefined || (k === 'page' && v === 1)) continue;
    out.append(k, v === true ? '1' : String(v));
  }
  return out.toString();
}
