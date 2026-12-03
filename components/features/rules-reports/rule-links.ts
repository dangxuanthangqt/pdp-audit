// Anchors and link targets of the 4 Rules pages (plan 261201-1055 phase 07; UI phase 10 renders them). One place, so
// every link a view model gives points at an anchor another view model renders:
//   /rules            id = <slug>                         a product type
//   /rules/catalog    id = <ID>                           a catalog rule
//   /rules/shared     id = shared-<unit>                  a shared unit; id = shared-<unit>--<key> one of its keys
//   /rules/history    ?unit=<unit key>&source=…&actor=…&page=…    filters (checked by rule-history-read-model.ts)

import { isSharedUnitName } from '@/lib/rules/standard/schemas-shared';

export const RULES_ROUTES = { productTypes: '/rules', catalog: '/rules/catalog', shared: '/rules/shared', history: '/rules/history' } as const;

const PRODUCT_TYPES = 'product-types/';
const SHARED = 'shared/';
const CATALOG = 'catalog/';

export const productTypeAnchor = (slug: string): string => slug;
export const catalogAnchor = (id: string): string => id;
export const sharedUnitAnchor = (name: string): string => `shared-${name}`;
export const sharedKeyAnchor = (name: string, key: string): string => `shared-${name}--${key}`;

export const productTypeHref = (slug: string): string => `${RULES_ROUTES.productTypes}#${productTypeAnchor(slug)}`;
export const catalogRuleHref = (id: string): string => `${RULES_ROUTES.catalog}#${catalogAnchor(id)}`;
export const sharedUnitHref = (name: string): string => `${RULES_ROUTES.shared}#${sharedUnitAnchor(name)}`;
export const sharedKeyHref = (name: string, key: string): string => `${RULES_ROUTES.shared}#${sharedKeyAnchor(name, key)}`;

/** The history page, filtered on one unit key (`product-types/<slug>`, `shared/<name>`) or not. */
export const historyHref = (unit?: string): string => historyFilterHref({ unit: unit ?? null });

/** The history page with these filters (page 1 and nulls left out), e.g. to open a set on the current page. */
export function historyFilterHref(f: { unit?: string | null; source?: string | null; actor?: string | null; page?: number; set?: number | null }): string {
  const q = new URLSearchParams();
  if (f.unit) q.set('unit', f.unit);
  if (f.source) q.set('source', f.source);
  if (f.actor) q.set('actor', f.actor);
  if (f.page !== undefined && f.page > 1) q.set('page', String(f.page));
  if (f.set) q.set('set', String(f.set));
  const text = q.toString();
  return text ? `${RULES_ROUTES.history}?${text}` : RULES_ROUTES.history;
}

/** The screen that reviews and applies the undo of change set `id`; `reason` is only the first text of its reason box (the person can change it). */
export function undoHref(id: number, opts: { reason?: string } = {}): string {
  const base = `${RULES_ROUTES.history}/${id}/undo`;
  return opts.reason ? `${base}?${new URLSearchParams({ reason: opts.reason }).toString()}` : base;
}

/**
 * Where a unit key is shown: a product type, a shared unit or a catalog rule. null for what has no page of its own:
 * the rules as a whole (`rules`), the whole catalog (`catalog`), a catalog file (`catalog-file/<name>`) and the
 * compiler's internal `compiled/<file>` (rule-issue.ts: never resolved to a unit).
 */
export function unitHref(unit: string): string | null {
  if (unit.startsWith(PRODUCT_TYPES)) return productTypeHref(unit.slice(PRODUCT_TYPES.length));
  if (unit.startsWith(SHARED)) {
    const name = unit.slice(SHARED.length);
    return isSharedUnitName(name) ? sharedUnitHref(name) : null;
  }
  if (unit.startsWith(CATALOG)) return catalogRuleHref(unit.slice(CATALOG.length));
  return null;
}
