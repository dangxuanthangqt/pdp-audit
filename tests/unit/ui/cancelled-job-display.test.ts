// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobStatusBadge } from '@/components/features/sources/job-status-badge';
import { JobProgress } from '@/components/jobs/job-progress';
import type { JobSnapshot } from '@/lib/ui/job-snapshot';
import { renderUi } from './helpers';

const snap = (over: Partial<JobSnapshot>): JobSnapshot => ({ id: 7, status: 'failed', progress_current: 3, progress_total: 10, progress_message: null, error: null, ...over });

describe('a cancelled job (failed + error "cancelled") reads "Đã huỷ", not as a failure', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const show = async (job: JobSnapshot) => {
    const onFinish = vi.fn();
    renderUi(h(JobProgress, { jobId: 7, fetchJob: vi.fn().mockResolvedValue(job), onFinish }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    return onFinish;
  };

  it('JobProgress: neutral "Đã huỷ" label and toast, the raw error is not printed, onFinish still runs', async () => {
    const onFinish = await show(snap({ error: 'cancelled' }));
    expect(screen.getAllByText('Lần chạy đã huỷ').length).toBeGreaterThan(0);
    expect(screen.getByRole('status', { name: '' }).textContent).toContain('Đã huỷ · 3/10');
    expect(screen.queryByText('cancelled')).toBeNull();
    expect(screen.queryByText('Lần chạy thất bại')).toBeNull();
    expect(screen.queryByText('Thất bại', { exact: false })).toBeNull();
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it('JobProgress: any other failed job is still "Thất bại" with its error', async () => {
    await show(snap({ error: 'lovepop.com trả về 429' }));
    expect(screen.getAllByText('Lần chạy thất bại').length).toBeGreaterThan(0);
    expect(screen.getAllByText('lovepop.com trả về 429').length).toBeGreaterThan(0);
    expect(screen.queryByText('Đã huỷ', { exact: false })).toBeNull();
  });

  it('JobStatusBadge (sources history): "Đã huỷ" only for failed + cancelled, "Thất bại" for another error or none', () => {
    const { unmount } = renderUi(h(JobStatusBadge, { status: 'failed', error: 'cancelled' }));
    expect(screen.getByText('Đã huỷ')).toBeTruthy();
    unmount();
    const other = renderUi(h(JobStatusBadge, { status: 'failed', error: 'boom' }));
    expect(screen.getByText('Thất bại')).toBeTruthy();
    other.unmount();
    renderUi(h(JobStatusBadge, { status: 'failed' }));
    expect(screen.getByText('Thất bại')).toBeTruthy();
  });
});
