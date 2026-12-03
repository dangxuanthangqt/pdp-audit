// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelJob } from '@/components/features/shared/cancel-job-client';
import { QueueWarningDialog } from '@/components/features/shared/queue-warning-dialog';
import type { ActiveJob } from '@/lib/ui/jobs-ahead';
import { renderUi } from './helpers';

afterEach(() => vi.unstubAllGlobals());

describe('cancelJob (client)', () => {
  const answer = (status: number) => {
    const fetchMock = vi.fn(async () => new Response('{}', { status }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('POSTs to the cancel route of the job and is ok on 200', async () => {
    const fetchMock = answer(200);
    expect(await cancelJob(12)).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/jobs/12/cancel', expect.objectContaining({ method: 'POST' }));
  });

  it('maps 404 / 409 to "ended" and every other status or a network error to "failed" (never throws)', async () => {
    for (const status of [404, 409]) {
      answer(status);
      expect(await cancelJob(1)).toEqual({ ok: false, reason: 'ended' });
    }
    for (const status of [400, 503]) {
      answer(status);
      expect(await cancelJob(1)).toEqual({ ok: false, reason: 'failed' });
    }
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    expect(await cancelJob(1)).toEqual({ ok: false, reason: 'failed' });
  });
});

describe('QueueWarningDialog cancel', () => {
  const running = (type: string): ActiveJob => ({
    id: 3, type, status: 'running', payload: { handle: 'valentines-day' }, progress_current: 120, progress_total: 600,
    started_at: '2026-12-03T10:00:00', heartbeat_at: null, created_at: '2026-12-03T10:00:00', finished_at: null,
  }) as ActiveJob;
  const open = (job: ActiveJob) =>
    renderUi(h(QueueWarningDialog, { open: true, onOpenChange: () => {}, ahead: [job], label: 'Quét collection', nowMs: new Date('2026-12-03T10:10:00').getTime(), onConfirm: () => {} }));

  it('has a labelled button that cancels the running task after a confirmation, then shows "Đang dừng…" in its place; "Hủy" (close) stays separate', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    open(running('scan'));
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Huỷ lần chạy #3' }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Huỷ lần chạy' }));
    await waitFor(() => expect(screen.getByText('Đang dừng…')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith('/api/jobs/3/cancel', expect.objectContaining({ method: 'POST' }));
    expect(screen.queryByRole('button', { name: 'Huỷ lần chạy #3' })).toBeNull();
    expect(screen.queryByText(/Đang chạy · 120\/600/)).toBeNull();
  });

  it('offers no cancel for a running task that cannot be cancelled', () => {
    open(running('odoo-load'));
    expect(screen.queryByRole('button', { name: /Huỷ lần chạy/ })).toBeNull();
  });
});
