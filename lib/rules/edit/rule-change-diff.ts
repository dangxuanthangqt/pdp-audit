// Difference between two rule models, by unit, for the review before a change is applied (import, edit, undo). Each
// changed unit lists its changed leaves exactly as the history will store them: unitChanges (history/
// write-rule-change-set.ts) over diffRuleValues, so what Vi reviews is what `rule_changes` gets. A unit added or
// removed as a whole is one leaf with path ''. Units in the file's order: product types by slug, then the 8 shared
// units in their fixed order. Pure (unitChanges only builds rows, it never touches a database).

import { productTypeUnitKey, sharedUnitKey } from '../rule-issue';
import { unitChanges } from '../history/write-rule-change-set';
import { CURRENT_SCHEMA_VERSION, type RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';

export interface UnitDiffLeaf {
  readonly path: string;
  /** undefined = absent before (added). */
  readonly old: unknown;
  /** undefined = absent after (removed). */
  readonly new: unknown;
  /** Index of a removed element of a keyed or word list in the old list. */
  readonly oldPosition?: number;
  /** Index of an added element of a keyed or word list in the new list. */
  readonly newPosition?: number;
}

export interface UnitDiff {
  readonly unit: string;
  readonly kind: RuleUnitKind;
  readonly change: 'added' | 'changed' | 'removed';
  readonly leaves: readonly UnitDiffLeaf[];
}

type Units = Map<string, { kind: RuleUnitKind; value: unknown }>;

function unitsOf(model: StandardRuleData): Units {
  const out: Units = new Map();
  for (const p of model.productTypes) out.set(productTypeUnitKey(productTypeSlug(p.configuration)), { kind: 'product-type', value: p });
  for (const name of SHARED_UNIT_NAMES) out.set(sharedUnitKey(name), { kind: name, value: model.shared[name] });
  return out;
}

const SHARED_ORDER = new Map(SHARED_UNIT_NAMES.map((n, i) => [sharedUnitKey(n), i]));
const PRODUCT_TYPES = 'product-types/';

/** Product types (by slug) before the shared units (fixed order). */
function compareUnits(a: string, b: string): number {
  const sa = SHARED_ORDER.get(a);
  const sb = SHARED_ORDER.get(b);
  if (sa === undefined && sb === undefined) return compareSlugs(a.slice(PRODUCT_TYPES.length), b.slice(PRODUCT_TYPES.length));
  if (sa === undefined || sb === undefined) return sa === undefined ? -1 : 1;
  return sa - sb;
}

export function diffRuleModels(before: StandardRuleData, after: StandardRuleData): UnitDiff[] {
  const a = unitsOf(before);
  const b = unitsOf(after);
  const keys = [...new Set([...a.keys(), ...b.keys()])].sort(compareUnits);
  const out: UnitDiff[] = [];
  for (const unit of keys) {
    const was = a.get(unit);
    const now = b.get(unit);
    const kind = (now ?? was)!.kind;
    const side = (u: typeof was) => u && { payload: u.value, version: CURRENT_SCHEMA_VERSION[kind] };
    const leaves = unitChanges(unit, side(was), side(now)).map(
      (c): UnitDiffLeaf => ({
        path: c.path,
        old: c.old,
        new: c.new,
        ...(c.oldPosition !== null && { oldPosition: c.oldPosition }),
        ...(c.newPosition !== null && { newPosition: c.newPosition }),
      }),
    );
    if (leaves.length) out.push({ unit, kind, change: !was ? 'added' : !now ? 'removed' : 'changed', leaves });
  }
  return out;
}
