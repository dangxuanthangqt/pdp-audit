// @vitest-environment jsdom
// The poll of the impact: every 2 s until the answer is final, through a lost connection, and never after unmount.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DraftState } from '@/components/features/rules-edit/review/draft-api-types';
import { useImpactPoll } from '@/components/features/rules-edit/review/use-impact-poll';
import { ApiError } from '@/components/features/shared/api-client';

const answer = (impact: DraftState['impact'], nowStale = false): DraftState => ({ draft: { id: 7, status: 'open' }, now: { stale: nowStale }, impact });
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const tick = () => act(async () => { await vi.advanceTimersByTimeAsync(2000); });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useImpactPoll', () => {
  it('asks at once, then every 2 s while queued or running, and stops at done', async () => {
    const fetchDraft = vi.fn()
      .mockResolvedValueOnce(answer({ status: 'queued' }))
      .mockResolvedValueOnce(answer({ status: 'running' }))
      .mockResolvedValue(answer({ status: 'failed', code: 'IMPACT_JOB_FAILED' }));
    const { result } = renderHook(() => useImpactPoll(7, { fetchDraft }));
    expect(result.current.impact).toBeNull();
    await flush();
    expect(result.current.impact).toEqual({ status: 'queued' });
    await tick();
    expect(result.current.impact).toEqual({ status: 'running' });
    await tick();
    expect(result.current.impact).toEqual({ status: 'failed', code: 'IMPACT_JOB_FAILED' });
    await tick();
    await tick();
    expect(fetchDraft).toHaveBeenCalledTimes(3);
  });

  it('keeps asking after a lost connection and says so; the next answer clears it', async () => {
    const fetchDraft = vi.fn()
      .mockRejectedValueOnce(new ApiError('network', 0, null, 'network'))
      .mockResolvedValueOnce(answer({ status: 'running' }))
      .mockResolvedValue(answer({ status: 'stale' }));
    const { result } = renderHook(() => useImpactPoll(7, { fetchDraft }));
    await flush();
    expect(result.current).toEqual({ impact: null, retrying: true });
    await tick();
    expect(result.current).toEqual({ impact: { status: 'running' }, retrying: false });
    await tick();
    expect(result.current.impact).toEqual({ status: 'stale' });
  });

  it('a draft behind the rules is stale whatever its impact says, and ends the poll', async () => {
    const fetchDraft = vi.fn().mockResolvedValue(answer({ status: 'queued' }, true));
    const { result } = renderHook(() => useImpactPoll(7, { fetchDraft }));
    await flush();
    expect(result.current.impact).toEqual({ status: 'stale' });
    await tick();
    expect(fetchDraft).toHaveBeenCalledTimes(1);
  });

  it('a draft the server no longer has stops the poll with a failed impact (Apply then says why)', async () => {
    const fetchDraft = vi.fn().mockRejectedValue(new ApiError('x', 404, { code: 'DRAFT_NOT_FOUND' }));
    const { result } = renderHook(() => useImpactPoll(7, { fetchDraft }));
    await flush();
    expect(result.current).toEqual({ impact: { status: 'failed', code: 'DRAFT_NOT_FOUND' }, retrying: false });
    await tick();
    expect(fetchDraft).toHaveBeenCalledTimes(1);
  });

  it('stops by itself on unmount, aborting the call in flight', async () => {
    let signal: AbortSignal | undefined;
    const fetchDraft = vi.fn(async (_id: number, s: AbortSignal) => {
      signal = s;
      return answer({ status: 'queued' });
    });
    const { unmount } = renderHook(() => useImpactPoll(7, { fetchDraft }));
    await flush();
    unmount();
    expect(signal?.aborted).toBe(true);
    await tick();
    await tick();
    expect(fetchDraft).toHaveBeenCalledTimes(1);
  });
});
