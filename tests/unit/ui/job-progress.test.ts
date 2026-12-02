// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobProgress } from '@/components/jobs/job-progress';
import type { JobSnapshot } from '@/lib/ui/job-snapshot';
import { renderUi, seriousViolations } from './helpers';

const snap = (over: Partial<JobSnapshot>): JobSnapshot => ({ id: 7, status: 'running', progress_current: 0, progress_total: 10, progress_message: null, error: null, ...over });

// Fake timers so the 2 s poll interval is exact; the fetcher is the real seam (same signature as the default one).
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('JobProgress', () => {
  it('polls every 2 seconds and shows progress', async () => {
    const fetchJob = vi.fn().mockResolvedValueOnce(snap({ progress_current: 1 })).mockResolvedValue(snap({ progress_current: 4, progress_message: 'Bước 3/6' }));
    renderUi(h(JobProgress, { jobId: 7, fetchJob }));
    await advance(0);
    expect(fetchJob).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
    await advance(1999);
    expect(fetchJob).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(fetchJob).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4');
    expect(screen.getByText('Bước 3/6')).toBeTruthy();
  });

  it('stops polling on done, calls onFinish once and toasts', async () => {
    const onFinish = vi.fn();
    const fetchJob = vi.fn().mockResolvedValueOnce(snap({})).mockResolvedValue(snap({ status: 'done', progress_current: 10 }));
    renderUi(h(JobProgress, { jobId: 7, fetchJob, onFinish }));
    await advance(0);
    await advance(2000);
    expect(onFinish).toHaveBeenCalledOnce();
    expect(screen.getAllByText('Lần chạy hoàn tất').length).toBeGreaterThan(0);
    await advance(10_000);
    expect(fetchJob).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('stops polling on failed and shows the reason', async () => {
    const fetchJob = vi.fn().mockResolvedValue(snap({ status: 'failed', error: 'lovepop.com trả về 429' }));
    renderUi(h(JobProgress, { jobId: 7, fetchJob }));
    await advance(0);
    await advance(10_000);
    expect(fetchJob).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('lovepop.com trả về 429').length).toBeGreaterThan(0);
  });

  it('draws no moving fill for a queued job (it has not started), only for a running one without a total', async () => {
    const queued = vi.fn().mockResolvedValue(snap({ status: 'queued', progress_total: null }));
    const { unmount } = renderUi(h(JobProgress, { jobId: 7, fetchJob: queued }));
    await advance(0);
    expect(screen.getByRole('progressbar').firstElementChild).toBeNull();
    unmount();
    const running = vi.fn().mockResolvedValue(snap({ status: 'running', progress_total: null }));
    renderUi(h(JobProgress, { jobId: 7, fetchJob: running }));
    await advance(0);
    expect(screen.getByRole('progressbar').firstElementChild?.className).toContain('animate-pulse');
  });

  it('keeps polling after a network error and says so', async () => {
    const fetchJob = vi.fn().mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(snap({}));
    renderUi(h(JobProgress, { jobId: 7, fetchJob }));
    await advance(0);
    expect(screen.getByText(/Failed to fetch/)).toBeTruthy();
    await advance(2000);
    expect(screen.queryByText(/Failed to fetch/)).toBeNull();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('stops polling and aborts the request on unmount', async () => {
    let signal!: AbortSignal;
    const fetchJob = vi.fn((_id: number | string, s: AbortSignal) => {
      signal = s;
      return Promise.resolve(snap({}));
    });
    const { unmount } = renderUi(h(JobProgress, { jobId: 7, fetchJob }));
    await advance(0);
    unmount();
    expect(signal.aborted).toBe(true);
    await advance(10_000);
    expect(fetchJob).toHaveBeenCalledTimes(1);
  });

  it('has no serious or critical axe violations', async () => {
    const fetchJob = vi.fn().mockResolvedValue(snap({ progress_current: 3 }));
    const { container } = renderUi(h(JobProgress, { jobId: 7, fetchJob }));
    await advance(0);
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });
});
