// @vitest-environment jsdom
// The preview while the profile is typed: one ask when the page opens, then one 600 ms after the last change; a new ask
// aborts the one still running and an older answer never replaces a newer one; a value with errors drops the table; a moved
// rules version stops the asking; a lost connection is a state with a retry. Fake timers and a fake `send`.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/components/features/shared/api-client';
import type { PreviewAnswer, PreviewSend } from '@/components/features/rules-edit/preview/preview-api-client';
import { useLiveSamplePreview } from '@/components/features/rules-edit/preview/use-live-sample-preview';

const UNIT = 'product-types/lovepop-card';
const rows = (total = 3): PreviewAnswer => ({ rows: [], sampled: Math.min(total, 10), total, done: [] });
const deferred = () => {
  let resolve!: (r: PreviewAnswer) => void;
  const promise = new Promise<PreviewAnswer>((res) => (resolve = res));
  return { promise, resolve };
};
const flush = async (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const useIt = (p: { unit: string | null; value: unknown; send: PreviewSend }) => useLiveSamplePreview({ unit: p.unit, value: p.value, baseVersion: 3, send: p.send });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useLiveSamplePreview', () => {
  it('asks at once when it opens, then 600 ms after the last change (not before), with the unit, the value and the version', async () => {
    const send = vi.fn<PreviewSend>(async () => rows());
    const { result, rerender } = renderHook((p) => useIt(p), { initialProps: { unit: UNIT, value: { price: 13 }, send } });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toEqual({ unit: UNIT, value: { price: 13 }, baseVersion: 3 });
    expect(result.current).toMatchObject({ status: 'done', answer: rows() });
    rerender({ unit: UNIT, value: { price: 14 }, send });
    rerender({ unit: UNIT, value: { price: 15 }, send });
    await flush(599);
    expect(send).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]![0].value).toEqual({ price: 15 });
  });

  it('a new ask aborts the one running; the older answer, arriving late, is dropped and the last table stays meanwhile', async () => {
    const first = deferred();
    const second = deferred();
    const signals: AbortSignal[] = [];
    const answers = [rows(1), first.promise, second.promise];
    const send = vi.fn<PreviewSend>(async (_b, signal) => (signals.push(signal), answers.shift()!));
    const { result, rerender } = renderHook((p) => useIt(p), { initialProps: { unit: UNIT, value: 1, send } });
    await flush();
    rerender({ unit: UNIT, value: 2, send });
    await flush(600);
    expect(result.current).toMatchObject({ status: 'running', answer: rows(1) });
    rerender({ unit: UNIT, value: 3, send });
    await flush(600);
    expect(signals[1]!.aborted).toBe(true);
    await act(async () => second.resolve(rows(3)));
    await act(async () => first.resolve(rows(2)));
    expect(result.current).toMatchObject({ status: 'done', answer: rows(3) });
  });

  it('a value with errors: status issues and no table; no unit: idle and nothing is sent', async () => {
    const send = vi.fn<PreviewSend>(async () => ({ issues: [] }));
    const { result, rerender } = renderHook((p) => useIt(p), { initialProps: { unit: UNIT as string | null, value: 1, send } });
    await flush();
    expect(result.current).toMatchObject({ status: 'issues', answer: null });
    rerender({ unit: null, value: 2, send });
    await flush(600);
    expect(result.current.status).toBe('idle');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('a moved rules version stops the asking; a lost connection is "offline" and Retry asks again', async () => {
    const conflict = new ApiError('moved', 409, { code: 'RULES_VERSION_CONFLICT' });
    const send = vi.fn<PreviewSend>(async () => { throw conflict; });
    const moved = renderHook((p) => useIt(p), { initialProps: { unit: UNIT, value: 1, send } });
    await flush();
    expect(moved.result.current.status).toBe('conflict');
    moved.rerender({ unit: UNIT, value: 2, send });
    await flush(600);
    expect(send).toHaveBeenCalledTimes(1);

    const lost = vi.fn<PreviewSend>().mockRejectedValueOnce(new ApiError('network', 0, null)).mockResolvedValue(rows());
    const offline = renderHook((p) => useIt(p), { initialProps: { unit: UNIT, value: 1, send: lost } });
    await flush();
    expect(offline.result.current.status).toBe('offline');
    act(() => offline.result.current.retry());
    await flush();
    expect(offline.result.current.status).toBe('done');
  });
});
