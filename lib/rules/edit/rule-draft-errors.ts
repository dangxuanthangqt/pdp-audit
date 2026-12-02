// Why a draft cannot be made, applied or undone. `code` is stable (the API and the screens map it); `extra` carries
// what the caller shows (the blocking issues, the change sets that block an undo). A version conflict is not here: it is
// the RuleChangeSetRefused of apply-rule-change-set.ts (code RULES_VERSION_CONFLICT), so one code covers every writer.

import { RuleChangeSetRefused } from '../history/apply-rule-change-set';
import { RULES_VERSION_CONFLICT, WHOLE_RULES_UNIT } from '../rule-issue';

export type RuleDraftErrorCode =
  | 'DRAFT_NOT_FOUND'
  | 'DRAFT_NOT_OPEN'
  | 'DRAFT_CORRUPT'
  | 'DRAFT_BLOCKED'
  | 'NOTHING_TO_APPLY'
  | 'REASON_INVALID'
  | 'BACKUP_FAILED'
  | 'RULES_UNREADABLE'
  | 'UNDO_NOT_POSSIBLE'
  | 'UNDO_BLOCKED'
  | 'UNDO_DRIFT';

export class RuleDraftError extends Error {
  constructor(readonly code: RuleDraftErrorCode, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'RuleDraftError';
  }
}

/** The rules are not at the version the caller read (same refusal applyRuleChangeSet raises inside its lock). */
export function versionConflict(expected: number, now: number): RuleChangeSetRefused {
  const message = `the rules changed since they were read (expected version ${expected}, now ${now}); reload and apply again`;
  return new RuleChangeSetRefused([{ severity: 'error', code: RULES_VERSION_CONFLICT, unit: WHOLE_RULES_UNIT, path: '', message }]);
}
