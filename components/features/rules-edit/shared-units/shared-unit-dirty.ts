// "This group's decision is still the previous one": the values changed and the decision of the whole group did not. Pure.

import { sameRuleValue } from '@/lib/rules/history/rule-value-diff';

type Obj = Record<string, unknown>;
const withoutDecision = (v: Obj): Obj => Object.fromEntries(Object.entries(v).filter(([key]) => key !== 'decision'));

export const groupDecisionIsStale = (value: Obj, baseline: Obj): boolean => !sameRuleValue(withoutDecision(value), withoutDecision(baseline)) && sameRuleValue(value.decision, baseline.decision);
