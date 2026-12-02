// The state machine of /rules/import: idle → picked → checking → invalid | nothing | review → applying → done. The file
// itself is held here (in memory only: no localStorage), so a failed send or a re-check sends the same File again.
// Pure; the component only dispatches. `conflict` is the rules moving while the person read: the dialog says so and the
// reason they typed is kept for the next try.

import type { ApplyFailure, ApplyProblem } from '../review/apply-error-text';
import type { CheckResult, IssueView } from '../review/draft-api-types';
import type { ProblemView } from './import-file-problem';

export type FlowPhase = 'idle' | 'picked' | 'checking' | 'invalid' | 'nothing' | 'review' | 'applying' | 'done';

export interface DoneInfo {
  changeSetId: number;
  units: number;
  backup: string | null;
}

export interface FlowState {
  phase: FlowPhase;
  file: File | null;
  /** About the file or its sending (under the picker). */
  problem: ProblemView | null;
  /** Not a problem: more than one file was dropped and the first was taken. */
  note: 'many' | null;
  check: CheckResult | null;
  reason: string;
  conflict: boolean;
  applyError: ApplyProblem | null;
  done: DoneInfo | null;
}

export type FlowAction =
  | { type: 'choose'; file: File | null; problem: ProblemView | null; many: boolean }
  | { type: 'checkStart' }
  | { type: 'checkDone'; result: CheckResult }
  | { type: 'checkFailed'; problem: ProblemView }
  | { type: 'reasonChange'; reason: string }
  | { type: 'applyStart' }
  | { type: 'applyFailed'; failure: ApplyFailure }
  | { type: 'applyDone'; done: DoneInfo }
  | { type: 'reset' };

export const initialFlowState: FlowState = {
  phase: 'idle', file: null, problem: null, note: null, check: null, reason: '', conflict: false, applyError: null, done: null,
};

/** What a checked file leads to: review only with a stored draft that changes something; nothing; or the errors. */
export function phaseOfCheck(result: CheckResult): 'review' | 'nothing' | 'invalid' {
  if (result.nothingChanged) return 'nothing';
  return result.canApply && result.draftId !== null && result.diff.length > 0 ? 'review' : 'invalid';
}

const blockedBy = (check: CheckResult | null, blocking: IssueView[]): CheckResult | null =>
  check && { ...check, canApply: false, blocking };

export function reduceImportFlow(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case 'choose':
      return { ...initialFlowState, phase: action.file ? 'picked' : 'idle', file: action.file, problem: action.problem, note: action.many ? 'many' : null };
    case 'checkStart':
      return { ...state, phase: 'checking', problem: null, check: null, conflict: false, applyError: null };
    case 'checkDone':
      return { ...state, phase: phaseOfCheck(action.result), check: action.result };
    case 'checkFailed':
      return { ...state, phase: 'picked', problem: action.problem };
    case 'reasonChange':
      return { ...state, reason: action.reason, applyError: null };
    case 'applyStart':
      return { ...state, phase: 'applying', applyError: null };
    case 'applyFailed': {
      const { failure } = action;
      if (failure.kind === 'conflict') return { ...state, phase: 'review', conflict: true };
      if (failure.kind === 'blocked') return { ...state, phase: 'invalid', check: blockedBy(state.check, failure.blocking) };
      return { ...state, phase: 'review', applyError: failure.kind === 'message' ? { key: failure.key } : { text: failure.text } };
    }
    case 'applyDone':
      return { ...state, phase: 'done', done: action.done };
    case 'reset':
      return initialFlowState;
  }
}
