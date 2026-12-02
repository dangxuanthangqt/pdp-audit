// A change in, an answer out: prepare it on the rules as they are now (the one pipeline, prepare-rule-change.ts) and,
// when it can be applied AND changes something, keep it as a draft to review and apply later. The answer is the same
// whatever the source (a file, an edit on screen, an undo):
//   draftId null + nothingChanged   the change equals the current rules: nothing to review
//   draftId null + !canApply        blocking issues: the issues and the difference still come back, nothing is stored
//   draftId null + check            only checked (a form validating as the person types), never stored
// `baseVersion`: the rules version the person was looking at; another current version → RULES_VERSION_CONFLICT now.

import type { DbHandle } from '@/lib/db/client';
import type { RuleDraftKind } from '@/lib/db/schema/rule-drafts';
import type { RuleIssue } from '../rule-issue';
import type { RuleFileScope } from '../rule-file/rule-file-format';
import type { FileUnitValue } from './issue-location';
import { prepareRuleChange, type RuleChange } from './prepare-rule-change';
import type { UnitDiff } from './rule-change-diff';
import { versionConflict } from './rule-draft-errors';
import { createDraft } from './rule-drafts-store';
import { loadRulesBase, type EditDeps } from './read-rules-base';

export interface DraftRequest {
  readonly change: RuleChange;
  readonly kind: RuleDraftKind;
  readonly actor: string;
  readonly baseVersion?: number;
  readonly fileSha256?: string | null;
  readonly undoOfSetId?: number | null;
  readonly check?: boolean;
}

export interface DraftOutcome {
  readonly draftId: number | null;
  readonly canApply: boolean;
  readonly nothingChanged: boolean;
  readonly blocking: readonly RuleIssue[];
  readonly warnings: readonly RuleIssue[];
  readonly diff: readonly UnitDiff[];
  readonly rulesVersion: number;
  /** A file: which one was read (not its units). */
  readonly file?: { readonly fileName: string; readonly scope: RuleFileScope | null; readonly rulesVersion: number | null };
  /** A file: its units as written, only to locate an issue in it (issueLocation); never sent to a client as is. */
  readonly fileUnits?: readonly FileUnitValue[];
}

export function createRuleDraft(h: Pick<DbHandle, 'db' | 'sqlite' | 'file'>, request: DraftRequest, deps: EditDeps & { now?: string } = {}): DraftOutcome {
  const base = loadRulesBase(h, deps);
  if (request.baseVersion !== undefined && request.baseVersion !== base.version) throw versionConflict(request.baseVersion, base.version);
  const prepared = prepareRuleChange(base.set, request.change, deps.schema ? { schema: deps.schema } : {});
  const nothingChanged = prepared.canApply && prepared.diff.length === 0;
  const store = prepared.canApply && !nothingChanged && !request.check;
  const draftId = store
    ? createDraft(h, { kind: request.kind, actor: request.actor, baseVersion: base.version, change: request.change, fileSha256: request.fileSha256, undoOfSetId: request.undoOfSetId }, deps.now)
    : null;
  const { file } = prepared;
  return {
    draftId,
    canApply: prepared.canApply,
    nothingChanged,
    blocking: prepared.blocking,
    warnings: prepared.warnings,
    diff: prepared.diff,
    rulesVersion: base.version,
    ...(file && { file: { fileName: file.fileName, scope: file.scope, rulesVersion: file.rulesVersion }, fileUnits: file.units }),
  };
}
