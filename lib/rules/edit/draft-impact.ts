// The impact of a change, from the change itself: prepare it on the rules as they are now (the one pipeline), compile
// the candidate and the current rules the way the app does (the rule model → the old-format objects the checkers take,
// both from ONE reading, so the only difference is the change), then compare their results (rule-impact.ts).
// `DRAFT_BLOCKED`: the change cannot be applied, so there is no candidate to measure. A rule set that does not compile
// (a compiler bug) gives the code of its first blocking issue (COMPILED_SHAPE_INVALID, ...).

import { loadCheckRules, type CheckRules } from '@/lib/checks/context';
import type { DbHandle } from '@/lib/db/client';
import { loadAllRules } from '../load-all-rules';
import { RuleUnitError } from '../rule-unit-error';
import { createModelRuleSource } from '../sources/model-rule-source';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { prepareRuleChange, type RuleChange } from './prepare-rule-change';
import { loadRulesBase, type EditDeps } from './read-rules-base';
import { RuleDraftError } from './rule-draft-errors';
import { computeRuleImpact, type ImpactOptions } from './rule-impact';
import type { ImpactSummary } from './impact-summary';

/** The rules of the checkers for a rule model, as the app would run them. RuleUnitError when they do not compile. */
export const checkRulesOf = (data: StandardRuleData): CheckRules => loadCheckRules(loadAllRules({ source: createModelRuleSource(data) }));

export class ImpactNotPossible extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'ImpactNotPossible';
  }
}

export interface PreparedImpact {
  readonly current: CheckRules;
  readonly candidate: CheckRules;
}

/** Both rule sets for `change` on the rules as they are (`base`). Throws RuleDraftError DRAFT_BLOCKED, or ImpactNotPossible with the code of the compile problem. */
export function prepareImpactRules(base: ReturnType<typeof loadRulesBase>, change: RuleChange, deps: EditDeps = {}): PreparedImpact {
  const prepared = prepareRuleChange(base.set, change, deps.schema ? { schema: deps.schema } : {});
  if (!prepared.canApply || !prepared.candidate) throw new RuleDraftError('DRAFT_BLOCKED', 'the change cannot be applied, so its impact cannot be measured');
  try {
    return { current: checkRulesOf(base.set.data), candidate: checkRulesOf(prepared.candidate) };
  } catch (err) {
    if (err instanceof RuleUnitError) throw new ImpactNotPossible(err.issues[0]?.code ?? 'RULES_INVALID', err.message);
    throw err;
  }
}

export interface DraftImpactOptions extends ImpactOptions {
  readonly deps?: EditDeps;
}

/** Impact of `change` on the products checked, now. Rejects with RuleDraftError DRAFT_BLOCKED / RULES_UNREADABLE or ImpactNotPossible. */
export async function computeDraftImpact(h: DbHandle, change: RuleChange, opts: DraftImpactOptions = {}): Promise<ImpactSummary> {
  const { current, candidate } = prepareImpactRules(loadRulesBase(h, opts.deps), change, opts.deps);
  return computeRuleImpact(h, candidate, current, opts);
}
