// @vitest-environment jsdom
// The check while typing (plan 261202-0025 phase 05): one answer per pause, the answer of an older ask never replaces a
// newer one, one check when the page opens, a lost connection and a moved version are states (not exceptions), and the
// answer of the server is sorted into fields. Fake timers and a fake `send`; the real routes are in profile-api-contract.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/components/features/shared/api-client';
import { useProfileCheck, type CheckSend } from '@/components/features/rules-edit/profile/use-profile-check';
import type { CheckResult, IssueView } from '@/components/features/rules-edit/review/draft-api-types';

const KNOWN = new Set(['group', 'price', 'configuration']);
const UNIT = 'product-types/lovepop-card';
const issue = (path: string, severity: IssueView['severity'] = 'error'): IssueView => ({
  code: 'X', severity, unit: UNIT, path, sentence: { key: 'ruleIssues.fallback', params: {} }, location: { display: path, filePointer: null, technical: path },
});
const answer = (over: Partial<CheckResult> = {}): CheckResult => ({ draftId: null, canApply: true, nothingChanged: false, blocking: [], warnings: [], diff: [], rulesVersion: 3, ...over });
const deferred = () => {
  let resolve!: (r: CheckResult) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<CheckResult>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};

interface Props {
  unit: string | null;
  value: unknown;
  send: CheckSend;
  mode?: 'edit' | 'new';
}
const useIt = (p: Props) =>
  useProfileCheck({ unit: p.unit, value: p.value, baseVersion: 3, index: { lists: {}, maps: {} }, known: KNOWN, ownUnits: [UNIT], mode: p.mode ?? 'edit', send: p.send, debounceMs: 400 });
const flush = async (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useProfileCheck', () => {
  it('checks once when it opens (no wait), sending the unit, the value and the version with check: true', async () => {
    const send = vi.fn<CheckSend>(async () => answer());
    const { result } = renderHook(() => useIt({ unit: UNIT, value: { group: 'card' }, send }));
    expect(result.current.status).toBe('running');
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toEqual({ unit: UNIT, value: { group: 'card' }, baseVersion: 3, check: true });
    expect(result.current.status).toBe('ok');
  });

  it('waits 400 ms after the last change, then asks once', async () => {
    const send = vi.fn<CheckSend>(async () => answer());
    const { rerender } = renderHook((p: Props) => useIt(p), { initialProps: { unit: UNIT, value: { n: 0 }, send } });
    await flush();
    send.mockClear();
    rerender({ unit: UNIT, value: { n: 1 }, send });
    await flush(300);
    rerender({ unit: UNIT, value: { n: 2 }, send });
    await flush(399);
    expect(send).not.toHaveBeenCalled();
    await flush(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].value).toEqual({ n: 2 });
  });

  it('the answer of an older ask is dropped when a newer one was made (and its request is aborted)', async () => {
    const first = deferred();
    const second = deferred();
    const send = vi.fn<CheckSend>().mockImplementationOnce(() => first.promise).mockImplementationOnce(() => second.promise);
    const { result, rerender } = renderHook((p: Props) => useIt(p), { initialProps: { unit: UNIT, value: { n: 1 }, send } });
    await flush();
    rerender({ unit: UNIT, value: { n: 2 }, send });
    await flush(400);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]![1].aborted).toBe(true);
    await act(async () => second.resolve(answer({ blocking: [issue('group')] })));
    expect(result.current.status).toBe('errors');
    await act(async () => first.resolve(answer()));
    expect(result.current.status).toBe('errors');
    expect(result.current.split.errors).toBe(1);
  });

  it('keeps the previous answer while the next is on its way (nothing jumps), then says what it found', async () => {
    const next = deferred();
    const send = vi.fn<CheckSend>().mockResolvedValueOnce(answer({ blocking: [issue('group')] })).mockImplementationOnce(() => next.promise);
    const { result, rerender } = renderHook((p: Props) => useIt(p), { initialProps: { unit: UNIT, value: { n: 1 }, send } });
    await flush();
    expect(result.current.status).toBe('errors');
    rerender({ unit: UNIT, value: { n: 2 }, send });
    await flush(400);
    expect(result.current.status).toBe('running');
    expect(result.current.split.byAddress.get('group')).toHaveLength(1);
    await act(async () => next.resolve(answer({ warnings: [issue('price', 'warning')] })));
    expect(result.current.status).toBe('warnings');
    expect(result.current.split.byAddress.has('group')).toBe(false);
    expect(result.current.split.warnings).toBe(1);
  });

  it('a version that moved (409) is the conflict state', async () => {
    const send = vi.fn<CheckSend>().mockRejectedValue(new ApiError('x', 409, { code: 'RULES_VERSION_CONFLICT' }));
    const { result } = renderHook(() => useIt({ unit: UNIT, value: { n: 1 }, send }));
    await flush();
    expect(result.current.status).toBe('conflict');
  });

  it('a lost connection is the offline state, and Check again asks again', async () => {
    const send = vi.fn<CheckSend>().mockRejectedValueOnce(new ApiError('x', 0, null, 'network')).mockResolvedValueOnce(answer());
    const { result } = renderHook(() => useIt({ unit: UNIT, value: { n: 1 }, send }));
    await flush();
    expect(result.current.status).toBe('offline');
    act(() => result.current.retry());
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('ok');
  });

  it('while in conflict nothing more is asked', async () => {
    const send = vi.fn<CheckSend>().mockRejectedValue(new ApiError('x', 409, { code: 'RULES_VERSION_CONFLICT' }));
    const { rerender } = renderHook((p: Props) => useIt(p), { initialProps: { unit: UNIT, value: { n: 1 }, send } });
    await flush();
    rerender({ unit: UNIT, value: { n: 2 }, send });
    await flush(1000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('no unit (no code yet, or a code that is taken): nothing is sent', async () => {
    const send = vi.fn<CheckSend>(async () => answer());
    const { result } = renderHook(() => useIt({ unit: null, value: {}, send }));
    await flush(1000);
    expect(send).not.toHaveBeenCalled();
    expect(result.current.status).toBe('idle');
  });

  it('issues go to their field, the orphans and the other profiles; info is dropped', async () => {
    const other: IssueView = { ...issue('name'), unit: 'product-types/bouquet' };
    const send = vi.fn<CheckSend>(async () => answer({ blocking: [issue('group'), issue(''), other], warnings: [issue('price', 'warning'), issue('price', 'info')] }));
    const { result } = renderHook(() => useIt({ unit: UNIT, value: {}, send }));
    await flush();
    const { split } = result.current;
    expect([...split.byAddress.keys()].sort()).toEqual(['group', 'price']);
    expect([split.orphan.length, split.other.length, split.errors, split.warnings]).toEqual([1, 1, 3, 1]);
  });

  it('on the add page a "changed" unit in the answer means the code is taken: the server would replace that profile', async () => {
    const send = vi.fn<CheckSend>(async () => answer({ diff: [{ unit: UNIT, kind: 'product-type', change: 'changed', leaves: [] }] }));
    const added = vi.fn<CheckSend>(async () => answer({ diff: [{ unit: UNIT, kind: 'product-type', change: 'added', leaves: [] }] }));
    const taken = renderHook(() => useIt({ unit: UNIT, value: {}, send, mode: 'new' }));
    const free = renderHook(() => useIt({ unit: UNIT, value: {}, send: added, mode: 'new' }));
    const edit = renderHook(() => useIt({ unit: UNIT, value: {}, send, mode: 'edit' }));
    await flush();
    expect([taken.result.current.takenUnit, free.result.current.takenUnit, edit.result.current.takenUnit]).toEqual([UNIT, null, null]);
  });

  it('adopt: the answer of a real "review" call is sorted into the fields like a check', async () => {
    const send = vi.fn<CheckSend>(async () => answer());
    const { result } = renderHook(() => useIt({ unit: UNIT, value: {}, send }));
    await flush();
    act(() => result.current.adopt(answer({ canApply: false, blocking: [issue('group')] }), { unit: UNIT, value: {}, index: { lists: {}, maps: {} }, ownUnits: [UNIT] }));
    expect(result.current.status).toBe('errors');
    expect(result.current.split.byAddress.get('group')).toHaveLength(1);
  });
});
