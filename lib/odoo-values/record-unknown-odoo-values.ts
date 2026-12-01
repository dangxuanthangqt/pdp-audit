// Records the values of the tracked Odoo fields (tracked-odoo-fields.ts) after an Odoo load and reports the new ones
// the rules do not know (plan 261201-1055 phase 07). It is the `recordValues` hook of `loadOdoo`, passed by the
// odoo-load job; the other worker loads get `baselineOnlyHook` (odoo-values-baseline.ts, re-exported here) by default
// and `loadOdoo` itself has no default (the ported tests load without any hook). A step that throws never fails the load.
//
//   baseline   delegated to odoo-values-baseline.ts (first time only; needs no rule, taken even while rules are blocked).
//   record     after a reload, or when `meta.odoo_values_for` names another file than the one loaded (a load that
//              ended before its values were recorded: the worker died, the rules were blocked, another job loaded it):
//              every value of the loaded products is upserted (recordOdooValueSightings: a value never seen is `new`,
//              a known row only gets its last sighting; status and acknowledgement are never touched) and
//              `odoo_values_for` is set, in one transaction. Reported: values first seen by this call that no rule
//              names (at most 50, field order then most products first) and their total.
//   blocked    a product type, shared/recipients, shared/seasons or the rules as a whole (RULES_STALE, …) has a
//              blocking issue: nothing is recorded and the job gets a warning; the next load with good rules catches up.

import { odooKnownValues, recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { nowIso } from '@/lib/db/time';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { getMeta, setMeta } from '@/lib/scan/meta';
import type { OdooLoadHook } from '@/lib/scan/odoo-load';
import { collectOdooValues, readStoredOdooValues } from './collect-odoo-values';
import { knownOdooValues, odooValuesRuleBlock, type KnownOdooValues } from './known-odoo-values';
import { baselineAfterLoad, baselineBeforeReplace, loadedOdooKey, VALUES_FOR_META_KEY, type ValuesHandle } from './odoo-values-baseline';
import { isTrackedOdooField, type TrackedOdooField } from './tracked-odoo-fields';

export { BASELINE_META_KEY, baselineOnlyHook, loadedOdooKey, VALUES_FOR_META_KEY } from './odoo-values-baseline';
/** How many new values a job result lists (the total is given beside). */
export const UNKNOWN_VALUES_LIMIT = 50;

export interface UnknownOdooValue {
  field: TrackedOdooField;
  value: string;
  /** Products of this load holding the value. */
  products: number;
}

/** What the odoo-load job adds to its result. */
export interface OdooValuesReport {
  unknownValues: UnknownOdooValue[];
  unknownValuesTotal: number;
  /** English, like the other job warnings: why nothing was recorded. */
  warnings: string[];
}

export interface OdooValuesRecorder {
  hook: OdooLoadHook;
  report(): OdooValuesReport;
}

/** Upsert every value of the loaded products; the ones first seen now that no rule names, sorted. */
function recordLoadedValues(h: ValuesHandle, at: string, key: string, known: KnownOdooValues): UnknownOdooValue[] {
  const sightings = collectOdooValues(readStoredOdooValues(h));
  const fresh = h.sqlite.transaction(() => {
    const seen = new Set(h.db.select({ field: odooKnownValues.field, value: odooKnownValues.value }).from(odooKnownValues).all().map((r) => valueKey(r.field, r.value)));
    recordOdooValueSightings(h.sqlite, sightings, { at, source: key });
    setMeta(h.db, VALUES_FOR_META_KEY, key);
    return sightings.filter((s) => !seen.has(valueKey(s.field, s.value)));
  }).immediate();
  return fresh
    .filter((s): s is typeof s & { field: TrackedOdooField } => isTrackedOdooField(s.field) && !known.isKnown(s.field, s.value))
    .map((s) => ({ field: s.field, value: s.value, products: s.productCount }));
}

const valueKey = (field: string, value: string): string => `${field}\u0000${value}`;
const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function createOdooValuesRecorder(opts: { rules?: () => LoadRulesResult; now?: () => string } = {}): OdooValuesRecorder {
  const rules = opts.rules ?? (() => loadAllRules());
  const now = opts.now ?? nowIso;
  let unknown: UnknownOdooValue[] = [];
  const warnings: string[] = [];

  const hook: OdooLoadHook = {
    beforeReplace: (h) => baselineBeforeReplace(h, now),
    afterLoad(h, result) {
      if (baselineAfterLoad(h, now)) return;
      const key = loadedOdooKey(h)!;
      if (!result.reloaded && getMeta(h.db, VALUES_FOR_META_KEY) === key) return;
      const loaded = rules();
      const block = odooValuesRuleBlock(loaded);
      if (block.length) {
        const why = [...new Set(block.map((i) => `${i.code} (${i.unit})`))].join(', ');
        warnings.push(`New Odoo values were not recorded: the rules cannot be used (${why}); the next Odoo load records them.`);
        return;
      }
      unknown = recordLoadedValues(h, now(), key, knownOdooValues(loaded.model.units));
    },
    failed(_step, error) {
      warnings.push(`New Odoo values were not recorded: ${errorText(error)}`);
    },
  };

  return {
    hook,
    report: () => ({ unknownValues: unknown.slice(0, UNKNOWN_VALUES_LIMIT), unknownValuesTotal: unknown.length, warnings: [...warnings] }),
  };
}
