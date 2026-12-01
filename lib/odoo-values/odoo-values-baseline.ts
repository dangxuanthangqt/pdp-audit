// The baseline of the Odoo values (plan 261201-1055 phase 07): the first time (no `meta.odoo_values_baseline_at`) the
// products already in `odoo_products` (before a reload replaces them), or the first file of a fresh install, are stored
// as acknowledged (`ack_source: baseline`) with the two meta keys, in one transaction. Needs no rule.
//
// `baselineOnlyHook` is what EVERY Odoo load of the worker runs when it is not given the full recorder
// (ensureOdooLoaded and importOdooUpload default to it: the scan, season, catalog and image-prepare jobs), so a new
// file one of those jobs loads before the first odoo-load job never hides its new values in the baseline. It writes
// only `odoo_known_values` and the two meta keys, and never records new values: `meta.odoo_values_for` keeps naming
// the products it baselined, so the next odoo-load job catches up on the file loaded since (record-unknown-odoo-values.ts).
// Kept apart from the recorder so lib/scan does not import the rules.

import type { DbHandle } from '@/lib/db/client';
import { ODOO_VALUES_META_KEYS, recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { odooProducts } from '@/lib/db/schema/odoo';
import { nowIso } from '@/lib/db/time';
import { getMeta, setMeta } from '@/lib/scan/meta';
import type { OdooLoadHook } from '@/lib/scan/odoo-load';
import { collectOdooValues, readStoredOdooValues } from './collect-odoo-values';

/** `odoo_values_baseline_at`, `odoo_values_for` (the schema lists them for `db:rollback-rules`). */
export const [BASELINE_META_KEY, VALUES_FOR_META_KEY] = ODOO_VALUES_META_KEYS;
const BASELINE_BY = 'baseline';

export type ValuesHandle = Pick<DbHandle, 'db' | 'sqlite'>;

/** `<odoo_source>|<odoo_source_date>` of the products in the table (null: nothing loaded yet). */
export function loadedOdooKey(h: Pick<DbHandle, 'db'>): string | null {
  const name = getMeta(h.db, 'odoo_source');
  return name === null ? null : `${name}|${getMeta(h.db, 'odoo_source_date') ?? ''}`;
}

export const hasOdooProducts = (h: Pick<DbHandle, 'db'>): boolean => h.db.select({ sku: odooProducts.sku }).from(odooProducts).limit(1).get() !== undefined;
const baselineTaken = (h: Pick<DbHandle, 'db'>): boolean => getMeta(h.db, BASELINE_META_KEY) !== null;

function takeBaseline(h: ValuesHandle, at: string): void {
  const key = loadedOdooKey(h);
  const sightings = collectOdooValues(readStoredOdooValues(h));
  h.sqlite.transaction(() => {
    recordOdooValueSightings(h.sqlite, sightings, { at, source: key, baseline: { by: BASELINE_BY } });
    setMeta(h.db, BASELINE_META_KEY, at);
    if (key !== null) setMeta(h.db, VALUES_FOR_META_KEY, key);
  }).immediate();
}

/** Before a reload replaces the products: baseline them when no baseline was taken yet. */
export function baselineBeforeReplace(h: ValuesHandle, now: () => string = nowIso): void {
  if (!baselineTaken(h) && hasOdooProducts(h)) takeBaseline(h, now());
}

/** After a load: true when there is nothing more to do (no products, or the baseline was taken just now). */
export function baselineAfterLoad(h: ValuesHandle, now: () => string = nowIso): boolean {
  if (loadedOdooKey(h) === null || !hasOdooProducts(h)) return true;
  if (baselineTaken(h)) return false;
  takeBaseline(h, now());
  return true;
}

export const baselineOnlyHook: OdooLoadHook = {
  beforeReplace: (h) => baselineBeforeReplace(h),
  afterLoad: (h) => void baselineAfterLoad(h),
  failed: (step, error) => console.warn(`[odoo-values] baseline not taken (${step}): ${error instanceof Error ? error.message : String(error)}`),
};
