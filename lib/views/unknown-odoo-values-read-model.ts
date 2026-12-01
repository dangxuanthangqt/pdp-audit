// New Odoo values to show (plan 261201-1055 phase 07): rows of `odoo_known_values` still `new` that the CURRENT rules do
// not name (a value a rule added since it was seen drops out without any write), merged with CONFIGURATION_WITHOUT_PROFILE
// (configurations the Odoo products use that no product type covers, acknowledged or not: their products get no price
// or name rule). One list for the /rules/history block and the dashboard banner (UI phase 10 builds the sentences).
// Nothing is dropped without a trace: a value last seen in an older Odoo load stays listed with `current: false`, and
// `namedByRules` counts the `new` rows left out because a current rule names them.

import { count, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooKnownValues } from '@/lib/db/schema/odoo-known-values';
import { odooProducts } from '@/lib/db/schema/odoo';
import { sortByFieldThenProducts } from '@/lib/odoo-values/collect-odoo-values';
import { knownOdooValues } from '@/lib/odoo-values/known-odoo-values';
import { loadedOdooKey } from '@/lib/odoo-values/odoo-values-baseline';
import { isTrackedOdooField, type TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';
import type { ParsedRuleUnits } from '@/lib/rules/sources/rule-source';
import { configurationsWithoutProfile } from '@/lib/rules/standard/configurations-without-profile';

/** How many values a list shows by default (the total is given beside). */
export const UNKNOWN_ODOO_VALUES_LIMIT = 50;

export interface UnknownOdooValueRow {
  field: TrackedOdooField;
  value: string;
  /** Products holding it at its last sighting (a configuration without a product type: the products loaded now). */
  products: number;
  /** Still `new` in odoo_known_values (seen by an Odoo load, not acknowledged, no rule names it). */
  isNew: boolean;
  /** CONFIGURATION_WITHOUT_PROFILE: loaded Odoo products use this configuration and no product type covers it. */
  withoutProfile: boolean;
  firstSeenAt: string | null;
  /** `<file>|<file date>` of the Odoo load that first saw it. */
  firstSeenSource: string | null;
  lastSeenAt: string | null;
  /** `<file>|<file date>` of the Odoo load that saw it last (a configuration without a product type: the loaded one). */
  lastSeenSource: string | null;
  /** The loaded Odoo products hold it (`lastSeenSource` is the loaded file); false: only an older load had it. */
  current: boolean;
}

export interface UnknownOdooValues {
  /** At most `limit`, field order then most products first. */
  values: UnknownOdooValueRow[];
  total: number;
  /** Count per field over all values (not only the listed ones). */
  byField: Partial<Record<TrackedOdooField, number>>;
  /** `<file>|<file date>` of the loaded Odoo products (null: none loaded). */
  currentSource: string | null;
  /** `new` rows not listed because a current rule names the value (they need no acknowledgement any more). */
  namedByRules: number;
}

type Handle = Pick<DbHandle, 'db'>;

function configurationCounts(h: Handle): Map<string | null, number> {
  const rows = h.db.select({ cfg: odooProducts.configuration, n: count() }).from(odooProducts).groupBy(odooProducts.configuration).all();
  return new Map(rows.map((r) => [r.cfg, r.n]));
}

/** The new values the rules in `units` do not know, with the configurations that have no product type. */
export function unknownOdooValues(h: Handle, units: ParsedRuleUnits, opts: { limit?: number } = {}): UnknownOdooValues {
  const known = knownOdooValues(units);
  const currentSource = loadedOdooKey(h);
  const rows = new Map<string, UnknownOdooValueRow>();
  let namedByRules = 0;
  for (const r of h.db.select().from(odooKnownValues).where(eq(odooKnownValues.status, 'new')).all()) {
    if (!isTrackedOdooField(r.field)) continue;
    if (known.isKnown(r.field, r.value)) {
      namedByRules += 1;
      continue;
    }
    rows.set(`${r.field}\u0000${r.value}`, {
      field: r.field, value: r.value, products: r.productCount, isNew: true, withoutProfile: false,
      firstSeenAt: r.firstSeenAt, firstSeenSource: r.firstSeenSource, lastSeenAt: r.lastSeenAt,
      lastSeenSource: r.lastSeenSource, current: currentSource !== null && r.lastSeenSource === currentSource,
    });
  }
  const counts = configurationCounts(h);
  for (const issue of configurationsWithoutProfile(units.productTypes, counts.keys())) {
    const value = issue.path; // the configuration (rule-issue.ts: a configuration without a unit)
    const key = `product_configuration\u0000${value}`;
    const products = counts.get(value) ?? 0;
    const row = rows.get(key);
    const loadedNow = { withoutProfile: true, products, lastSeenSource: currentSource, current: true };
    if (row) rows.set(key, { ...row, ...loadedNow });
    else rows.set(key, { field: 'product_configuration', value, isNew: false, firstSeenAt: null, firstSeenSource: null, lastSeenAt: null, ...loadedNow });
  }
  const all = sortByFieldThenProducts([...rows.values()], (r) => r.products);
  const byField: UnknownOdooValues['byField'] = {};
  for (const r of all) byField[r.field] = (byField[r.field] ?? 0) + 1;
  return { values: all.slice(0, opts.limit ?? UNKNOWN_ODOO_VALUES_LIMIT), total: all.length, byField, currentSource, namedByRules };
}
