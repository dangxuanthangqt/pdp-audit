// "Unsaved" and "this part changed" for the profile form, as pure functions of two values (the one the form makes now and
// the one it started from). A decision is about the value it sits on: when a part changed and its decision did not, the
// form says so (the decision is still the previous person's).

import { sameRuleValue } from '@/lib/rules/history/rule-value-diff';

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const withoutDecision = (v: unknown): Obj => Object.fromEntries(Object.entries(asObj(v)).filter(([k]) => k !== 'decision'));

export const isDirty = (value: unknown, baseline: unknown): boolean => !sameRuleValue(value, baseline);

export interface ChangedHints {
  profile: boolean;
  price: boolean;
  name: boolean;
  description: boolean;
}

/**
 * Per part: did what the decision is about change while the decision itself stayed as it was? (Only then the form reminds that
 * the decision is the previous one.) The profile's own decision is about its plain fields: configuration, group, audit, notes.
 */
export function changedHints(value: unknown, baseline: unknown): ChangedHints {
  const [now, before] = [asObj(value), asObj(baseline)];
  const part = (key: string): boolean =>
    !sameRuleValue(withoutDecision(now[key]), withoutDecision(before[key])) && sameRuleValue(asObj(now[key]).decision, asObj(before[key]).decision);
  const plain = (o: Obj): Obj => ({ configuration: o.configuration, group: o.group, audited: o.audited, notes: o.notes });
  return {
    profile: !sameRuleValue(plain(now), plain(before)) && sameRuleValue(now.decision, before.decision),
    price: part('price'),
    name: part('name'),
    description: part('description'),
  };
}
