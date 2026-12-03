// The forms no longer have a Decision box (plan 261202-2229 phase 05), so a hand edit made on screen records who decided it
// here instead: in the candidate of a `ui` draft, every entry the edit touches that has no decision yet gets one from the
// person who confirmed (actor, today, "edited in the app", and the reason asked at the confirmation as the note). An entry
// that already has a decision keeps it: the history (rule_changes) is the full record of who changed what and when.
//
// Which entries: the same ones validate-word-lists-and-decisions.ts reports as RULE_WITHOUT_DECISION (the unit, and every
// object entry of a list of objects, at any depth; a word of a word list never), and the same reading of "touched" as
// decisions-changed-since-cutover.ts `covers`, on the paths of the diff the person reviewed. Pure: returns a copy.

import { productTypeUnitKey, sharedUnitKey } from '../rule-issue';
import { covers } from '../history/decisions-changed-since-cutover';
import { keyedIssuePath } from '../history/keyed-issue-path';
import type { Decision } from '../decision-schema';
import { productTypeSlug } from '../standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';
import type { UnitDiff } from './rule-change-diff';

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
/** `{value, decision}`: a word with a decision. */
const isWordWithDecision = (v: unknown): boolean => isObject(v) && typeof v.value === 'string' && isObject(v.decision) && Object.keys(v).length === 2;
const isWordList = (list: readonly unknown[]): boolean => list.length > 0 && list.every((x) => typeof x === 'string' || isWordWithDecision(x));

function stampUnit(root: Obj, touched: readonly string[], decision: Decision): void {
  const stamp = (target: Obj, path: string): void => {
    if (target.decision === undefined && touched.some((c) => covers(c, path))) target.decision = { ...decision };
  };
  const walk = (value: unknown, parts: readonly PropertyKey[]): void => {
    if (Array.isArray(value)) {
      if (isWordList(value)) return;
      value.forEach((item, i) => {
        if (!isObject(item)) return;
        const at = [...parts, i];
        stamp(item, keyedIssuePath(root, at));
        walk(item, at);
      });
      return;
    }
    if (!isObject(value)) return;
    for (const [k, v] of Object.entries(value)) if (k !== 'decision') walk(v, [...parts, k]);
  };
  stamp(root, '');
  walk(root, []);
}

/** A copy of `candidate` with `decision` on every touched entry of the changed units that has none. */
export function stampMissingDecisions(candidate: StandardRuleData, diff: readonly UnitDiff[], decision: Decision): StandardRuleData {
  const next = structuredClone(candidate);
  const values = new Map<string, Obj>();
  for (const p of next.productTypes) values.set(productTypeUnitKey(productTypeSlug(p.configuration)), p as unknown as Obj);
  for (const name of SHARED_UNIT_NAMES) values.set(sharedUnitKey(name), next.shared[name] as unknown as Obj);
  for (const d of diff) {
    const root = d.change === 'removed' ? undefined : values.get(d.unit);
    if (root) stampUnit(root, d.leaves.map((l) => l.path), decision);
  }
  return next;
}
