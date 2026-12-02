// A draft as the review screen needs it: the draft itself and, while it is open, how it stands on the rules as they
// are NOW (the change prepared again): still applicable, or stale because the rules moved on since it was made.

import type { DbHandle } from '@/lib/db/client';
import type { RuleIssue } from '../rule-issue';
import { prepareRuleChange } from './prepare-rule-change';
import { loadRulesBase, type EditDeps } from './read-rules-base';
import type { UnitDiff } from './rule-change-diff';
import { RuleDraftError } from './rule-draft-errors';
import { getDraft, type RuleDraft } from './rule-drafts-store';
import type { FileUnitValue } from './issue-location';

export interface DraftEvaluation {
  readonly draft: RuleDraft;
  /** Open draft only; null for an applied or discarded one. */
  readonly now: null | {
    readonly rulesVersion: number;
    /** The rules moved on since the draft was made: it cannot be applied, make it again. */
    readonly stale: boolean;
    readonly canApply: boolean;
    readonly blocking: readonly RuleIssue[];
    readonly warnings: readonly RuleIssue[];
    readonly diff: readonly UnitDiff[];
    readonly fileUnits?: readonly FileUnitValue[];
  };
}

export function evaluateRuleDraft(h: Pick<DbHandle, 'db' | 'sqlite' | 'file'>, id: number, deps: EditDeps = {}): DraftEvaluation {
  const draft = getDraft(h, id);
  if (!draft) throw new RuleDraftError('DRAFT_NOT_FOUND', `draft ${id} not found`);
  if (draft.status !== 'open') return { draft, now: null };
  const base = loadRulesBase(h, deps);
  const prepared = prepareRuleChange(base.set, draft.change, deps.schema ? { schema: deps.schema } : {});
  const stale = base.version !== draft.baseVersion;
  return {
    draft,
    now: {
      rulesVersion: base.version,
      stale,
      canApply: prepared.canApply && prepared.diff.length > 0 && !stale,
      blocking: prepared.blocking,
      warnings: prepared.warnings,
      diff: prepared.diff,
      ...(prepared.file && { fileUnits: prepared.file.units }),
    },
  };
}
