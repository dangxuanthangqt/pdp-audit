// The state machine of /rules/import: idle → picked → checking → invalid | nothing | review → applying → done, with the
// conflict (the rules moved while the person was reading) and every way back. Pure: the component only dispatches.
import { describe, expect, it } from 'vitest';
import { initialFlowState, phaseOfCheck, reduceImportFlow, type FlowAction, type FlowState } from '@/components/features/rules-edit/import/import-flow-state';
import type { CheckResult, IssueView } from '@/components/features/rules-edit/review/draft-api-types';

const file = new File(['{}'], 'rules.json');
const issue = (unit: string): IssueView => ({
  code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit, path: 'price', sentence: { key: 'ruleIssues.zod.required', params: {} },
  location: { display: `${unit} › price`, filePointer: null, technical: 'x' },
});
const result = (over: Partial<CheckResult> = {}): CheckResult => ({
  draftId: 7, canApply: true, nothingChanged: false, blocking: [], warnings: [], rulesVersion: 3,
  diff: [{ unit: 'product-types/a', kind: 'product-type', change: 'changed', leaves: [{ path: 'price', old: 1, new: 2 }] }], ...over,
});

const run = (actions: FlowAction[], from: FlowState = initialFlowState): FlowState => actions.reduce(reduceImportFlow, from);
const picked = () => run([{ type: 'choose', file, problem: null, many: false }]);
const reviewing = () => run([{ type: 'checkStart' }, { type: 'checkDone', result: result() }], picked());

describe('phaseOfCheck', () => {
  it('review when it can be applied and changes something, nothing when it changes nothing, invalid otherwise', () => {
    expect(phaseOfCheck(result())).toBe('review');
    expect(phaseOfCheck(result({ draftId: null, nothingChanged: true, diff: [] }))).toBe('nothing');
    expect(phaseOfCheck(result({ draftId: null, canApply: false, blocking: [issue('product-types/a')] }))).toBe('invalid');
  });

  it('never offers review without a stored draft or with an empty diff (it would have nothing to apply)', () => {
    expect(phaseOfCheck(result({ draftId: null }))).toBe('invalid');
    expect(phaseOfCheck(result({ canApply: false }))).toBe('invalid');
  });
});

describe('choose', () => {
  it('holds the file in state: picked, or picked with a problem that locks the check', () => {
    expect(picked()).toMatchObject({ phase: 'picked', file, problem: null, note: null });
    const bad = run([{ type: 'choose', file, problem: { code: 'notJson' }, many: false }]);
    expect(bad).toMatchObject({ phase: 'picked', problem: { code: 'notJson' } });
  });

  it('notes that more than one file was dropped; no file goes back to idle', () => {
    expect(run([{ type: 'choose', file, problem: null, many: true }]).note).toBe('many');
    expect(run([{ type: 'choose', file: null, problem: null, many: false }]).phase).toBe('idle');
  });

  it('a new file clears the old result, the reason and the conflict', () => {
    const state = run([{ type: 'reasonChange', reason: 'because' }, { type: 'choose', file, problem: null, many: false }], reviewing());
    expect(state).toMatchObject({ phase: 'picked', check: null, reason: '', conflict: false, applyError: null });
  });
});

describe('check', () => {
  it('checking, then the phase the answer says', () => {
    expect(run([{ type: 'checkStart' }], picked()).phase).toBe('checking');
    expect(reviewing()).toMatchObject({ phase: 'review', check: { draftId: 7 } });
    const invalid = run([{ type: 'checkStart' }, { type: 'checkDone', result: result({ draftId: null, canApply: false, blocking: [issue('product-types/a')] }) }], picked());
    expect(invalid.phase).toBe('invalid');
    const nothing = run([{ type: 'checkStart' }, { type: 'checkDone', result: result({ draftId: null, nothingChanged: true, diff: [] }) }], picked());
    expect(nothing.phase).toBe('nothing');
  });

  it('a failed send goes back to picked with the problem, keeping the file to retry', () => {
    const state = run([{ type: 'checkStart' }, { type: 'checkFailed', problem: { code: 'unreadable' } }], picked());
    expect(state).toMatchObject({ phase: 'picked', file, problem: { code: 'unreadable' } });
  });

  it('checking again keeps the file and the reason, drops the old result and the conflict', () => {
    const conflicted = run([{ type: 'reasonChange', reason: 'why' }, { type: 'applyStart' }, { type: 'applyFailed', failure: { kind: 'conflict' } }], reviewing());
    expect(conflicted).toMatchObject({ phase: 'review', conflict: true, reason: 'why' });
    const again = run([{ type: 'checkStart' }], conflicted);
    expect(again).toMatchObject({ phase: 'checking', file, reason: 'why', conflict: false, check: null });
  });
});

describe('apply', () => {
  const applying = () => run([{ type: 'reasonChange', reason: 'new price' }, { type: 'applyStart' }], reviewing());

  it('applying, then done with what the server said', () => {
    expect(applying().phase).toBe('applying');
    const done = run([{ type: 'applyDone', done: { changeSetId: 12, units: 1, backup: 'b.db' } }], applying());
    expect(done).toMatchObject({ phase: 'done', done: { changeSetId: 12, units: 1, backup: 'b.db' } });
  });

  it('a conflict goes back to review in conflict state, the reason kept', () => {
    expect(run([{ type: 'applyFailed', failure: { kind: 'conflict' } }], applying())).toMatchObject({ phase: 'review', conflict: true, reason: 'new price' });
  });

  it('a draft that is blocked now goes back to the errors with the new ones, nothing left to apply', () => {
    const state = run([{ type: 'applyFailed', failure: { kind: 'blocked', blocking: [issue('shared/seasons')] } }], applying());
    expect(state.phase).toBe('invalid');
    expect(state.check).toMatchObject({ canApply: false, blocking: [{ unit: 'shared/seasons' }] });
    expect(state.reason).toBe('new price');
  });

  it('another refusal stays in review with its sentence, so the dialog can say it and be retried', () => {
    expect(run([{ type: 'applyFailed', failure: { kind: 'message', key: 'backup' } }], applying())).toMatchObject({ phase: 'review', applyError: { key: 'backup' }, conflict: false });
    expect(run([{ type: 'applyFailed', failure: { kind: 'text', text: 'Could not connect' } }], applying()).applyError).toEqual({ text: 'Could not connect' });
  });

  it('starting again clears the last refusal; editing the reason clears it too', () => {
    const failed = run([{ type: 'applyFailed', failure: { kind: 'message', key: 'notOpen' } }], applying());
    expect(run([{ type: 'applyStart' }], failed).applyError).toBeNull();
    expect(run([{ type: 'reasonChange', reason: 'x' }], failed).applyError).toBeNull();
  });
});

describe('reset', () => {
  it('goes back to the empty start from anywhere', () => {
    expect(run([{ type: 'reset' }], reviewing())).toEqual(initialFlowState);
    expect(initialFlowState).toMatchObject({ phase: 'idle', file: null, check: null, reason: '', done: null });
  });
});
