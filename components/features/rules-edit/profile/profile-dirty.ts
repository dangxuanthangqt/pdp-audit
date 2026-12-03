// "Unsaved" for the profile form (and the shared forms), as a pure function of two values: the one the form makes now and the one
// it started from.

import { sameRuleValue } from '@/lib/rules/history/rule-value-diff';

export const isDirty = (value: unknown, baseline: unknown): boolean => !sameRuleValue(value, baseline);
