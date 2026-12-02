// How an answer of POST /api/rules/drafts {undoOf} becomes a refusal the screen words: by its code and the sets or units the
// server named; a body that does not carry them, or a code it does not know, is a plain failure (never a half-told refusal).
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/components/features/shared/api-client';
import { allUndoable, refusalOfCheck, refusalOfError } from '@/components/features/rules-edit/history/undo-refusal';
import { checked } from './import-flow-test-kit';

const refused = (code: string, body: object = {}) => new ApiError('English line', 409, { error: 'English line', code, ...body });
const set = (source: string) => ({ id: 4, at: '2026-12-02T14:05:00', actor: 'Linh', source, units: ['product-types/bouquet'] });

describe('refusalOfError', () => {
  it('blocked and drifted carry what the server named', () => {
    expect(refusalOfError(refused('UNDO_BLOCKED', { blockedBy: [set('ui')] }))).toEqual({ kind: 'blocked', sets: [set('ui')] });
    expect(refusalOfError(refused('UNDO_DRIFT', { units: ['shared/naming'] }))).toEqual({ kind: 'drift', units: ['shared/naming'] });
    expect(refusalOfError(refused('UNDO_NOT_POSSIBLE'))).toEqual({ kind: 'notPossible' });
  });

  it('a refusal without its details, an unknown code and a lost connection are plain failures', () => {
    for (const error of [refused('UNDO_BLOCKED'), refused('UNDO_DRIFT', { units: [] }), refused('SOMETHING_NEW'), new Error('network'), new ApiError('x', 500, null)]) {
      expect(refusalOfError(error)).toEqual({ kind: 'failed', error });
    }
  });
});

describe('refusalOfCheck and allUndoable', () => {
  it('a stored draft is no refusal; blocking issues are one; nothing to change is one', () => {
    expect(refusalOfCheck(checked())).toBeNull();
    expect(refusalOfCheck(checked({ draftId: null, nothingChanged: true, diff: [] }))).toEqual({ kind: 'nothing' });
    const issue = { code: 'X', severity: 'error' as const, unit: 'u', path: 'p', sentence: { key: 'ruleIssues.zod.required', params: {} }, location: { display: 'u', filePointer: null, technical: 't' } };
    expect(refusalOfCheck(checked({ draftId: null, blocking: [issue] }))).toEqual({ kind: 'invalid', issues: [issue] });
  });

  it('"undo the newest first" is a way on only when every blocker is one an undo can reach', () => {
    expect(allUndoable([set('ui'), set('import'), set('undo')])).toBe(true);
    expect(allUndoable([set('ui'), set('upgrade')])).toBe(false);
  });
});
