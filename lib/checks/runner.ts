// Runs the checkers over products (Python `checks/runner.py` run_price_checks / run_name_checks /
// run_description_checks without the DB write, and `status_counts`). Storing is save-results.ts; the order of the
// areas and of the products is kept so callers can store and report exactly like Python.

import type { CheckResult } from '@/lib/checks/model';
import { DESC_ITEMS, NAME_ITEMS, PRICE_ITEMS } from '@/lib/domain/check-items';
import type { CheckProduct } from '@/lib/domain/product';
import { PyCounter } from '@/lib/py-compat/most-common';
import type { Checkers } from './context';

export type CheckOnly = 'price' | 'name' | 'desc';
export const CHECK_AREAS: readonly CheckOnly[] = ['price', 'name', 'desc'];

/** The check items each area stores (save_results replaces exactly these for a handle). */
export const ITEMS_BY_AREA: Readonly<Record<CheckOnly, readonly string[]>> = { price: PRICE_ITEMS, name: NAME_ITEMS, desc: DESC_ITEMS };

export type ProductResults<P> = [product: P, results: CheckResult[]][];
export type AreaResults<P> = Record<CheckOnly, ProductResults<P>>;

/** Run one area (or all, `only` undefined) over the products, in product order. Areas not run stay empty. */
export function runChecks<P extends CheckProduct>(checkers: Checkers, products: readonly P[], only?: CheckOnly): AreaResults<P> {
  const out: AreaResults<P> = { price: [], name: [], desc: [] };
  for (const area of CHECK_AREAS) {
    if (only !== undefined && only !== area) continue;
    const checker = checkers[area];
    out[area] = products.map((p) => [p, checker.check(p)]);
  }
  return out;
}

/** All 17 results of one product in Python order: price → name → description. */
export const checkProduct = (checkers: Checkers, p: CheckProduct): CheckResult[] =>
  [...checkers.price.check(p), ...checkers.name.check(p), ...checkers.desc.check(p)];

/** `status_counts`: check item → Counter of statuses. */
export function statusCounts(results: Iterable<readonly [unknown, readonly CheckResult[]]>): Map<string, PyCounter<string>> {
  const counts = new Map<string, PyCounter<string>>();
  for (const [, rs] of results) {
    for (const r of rs) {
      let c = counts.get(r.check_item);
      if (!c) counts.set(r.check_item, (c = new PyCounter<string>()));
      c.add(r.status);
    }
  }
  return counts;
}
