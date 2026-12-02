// How a refusal of the apply route is told to the person: the dialog's own states (conflict), a trip back to the errors
// (blocked), a sentence for each other code, and the error text for anything not known.
import { describe, expect, it } from 'vitest';
import { applyFailureOf } from '@/components/features/rules-edit/review/apply-error-text';
import { ApiError } from '@/components/features/shared/api-client';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

const refused = (status: number, code: string, extra: Record<string, unknown> = {}) => new ApiError('x', status, { error: 'x', code, ...extra });
const issue = { code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit: 'shared/seasons', path: 'occasions', sentence: { key: 'ruleIssues.zod.required', params: {} }, location: { display: 'd', filePointer: null, technical: 't' } };

describe('applyFailureOf', () => {
  it('a version conflict is the dialog conflict state', () => {
    expect(applyFailureOf(refused(409, 'RULES_VERSION_CONFLICT'))).toEqual({ kind: 'conflict' });
  });

  it('a draft blocked now brings its errors back to step 2', () => {
    expect(applyFailureOf(refused(409, 'DRAFT_BLOCKED', { blocking: [issue] }))).toEqual({ kind: 'blocked', blocking: [issue] });
  });

  it('without readable errors a blocked draft still has its sentence', () => {
    expect(applyFailureOf(refused(409, 'DRAFT_BLOCKED'))).toEqual({ kind: 'message', key: 'blocked' });
    expect(applyFailureOf(refused(409, 'DRAFT_BLOCKED', { blocking: [{ nope: 1 }] }))).toEqual({ kind: 'message', key: 'blocked' });
  });

  it('every other code has one sentence key, and each key exists in vi and en', () => {
    const cases: [number, string, string][] = [
      [409, 'DRAFT_NOT_OPEN', 'notOpen'], [404, 'DRAFT_NOT_FOUND', 'notOpen'], [409, 'NOTHING_TO_APPLY', 'nothing'],
      [500, 'BACKUP_FAILED', 'backup'], [400, 'REASON_INVALID', 'reasonInvalid'],
    ];
    for (const [status, code, key] of cases) {
      expect(applyFailureOf(refused(status, code)), code).toEqual({ kind: 'message', key });
      for (const catalog of [vi, en]) expect((catalog.rulesEdit.confirm.error as Record<string, string>)[key], `${code} ${key}`).toBeTypeOf('string');
    }
  });

  it('anything else is handed back to be worded as a generic error', () => {
    const network = new ApiError('network', 0, null, 'network');
    expect(applyFailureOf(network)).toEqual({ kind: 'other', error: network });
    const other = new Error('boom');
    expect(applyFailureOf(other)).toEqual({ kind: 'other', error: other });
  });
});
