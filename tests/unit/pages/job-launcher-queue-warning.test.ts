// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { mockFetch } from './fetch-mock';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport();

const JOB_DONE = { id: 7, status: 'done', progress_current: 3, progress_total: 3, progress_message: null, error: null };
const activeJob = (over: Record<string, unknown>) => ({
  id: 3, type: 'scan', status: 'running', payload: { handle: 'valentines-day', offline: false }, progress_current: 120, progress_total: 600,
  progress_message: null, created_at: '2026-12-03T10:00:00', started_at: '2026-12-03T10:00:00', heartbeat_at: null, finished_at: null, error: null, result: null, ...over,
});
const SCAN_B = { type: 'scan', payload: { handle: 'birthday' }, label: 'Quét collection' } as const;

describe('JobLauncher second-job warning', () => {
  it('creates the job straight away when nothing is running or queued', async () => {
    const api = mockFetch({ 'GET /api/jobs': { body: { jobs: [] } }, 'POST /api/jobs': { body: { id: 7 } }, 'GET /api/jobs/7': { body: JOB_DONE } });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    expect(await screen.findByText(/Đã xếp lần chạy #7/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.callsTo('GET', '/api/jobs')[0]!.url).toBe('/api/jobs?status=running,queued&limit=200');
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(1);
  });

  it('shows the running job and waits: nothing is created until "Xếp hàng"', async () => {
    const api = mockFetch({
      'GET /api/jobs': { body: { jobs: [activeJob({ id: 9, status: 'queued', started_at: null, payload: { handle: 'later' } }), activeJob({})] } },
      'POST /api/jobs': { body: { id: 7 } },
      'GET /api/jobs/7': { body: JOB_DONE },
    });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('#3');
    expect(dialog.textContent).toContain('valentines-day');
    expect(dialog.textContent).toContain('120/600');
    expect(dialog.textContent).toContain('1 lần chạy nữa đang chờ');
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Xếp hàng' }));
    expect(await screen.findByText(/Đã xếp lần chạy #7/)).toBeTruthy();
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('measures the running job in the server clock (server_now), not the browser clock: a server at another time zone still gives 10 minutes', async () => {
    mockFetch({
      'GET /api/jobs': { body: { jobs: [activeJob({ started_at: '2026-12-03T17:00:00' })], server_now: '2026-12-03T17:10:00' } },
    });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Đã chạy 10 phút');
    expect(dialog.textContent).toContain('Còn khoảng 40 phút');
  });

  it('asks nothing when the same request is already running, even with another job queued behind it', async () => {
    mockFetch({
      'GET /api/jobs': { body: { jobs: [activeJob({ id: 9, status: 'queued', started_at: null, payload: { handle: 'later' } }), activeJob({ payload: { handle: 'birthday', offline: false, gridId: null, fetchPdp: true, only: null } })] } },
      'POST /api/jobs': { status: 409, body: { error: 'dup', job: { id: 3 } } },
      'GET /api/jobs/3': { body: JOB_DONE },
    });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    expect(await screen.findByText(/Đang có lần chạy #3 cùng loại/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('with only queued jobs (none running) the intro does not end in a colon and the queue sentence stands alone', async () => {
    mockFetch({ 'GET /api/jobs': { body: { jobs: [activeJob({ id: 9, status: 'queued', started_at: null, payload: { handle: 'later' } })] } } });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('nên lần chạy của bạn sẽ xếp phía sau.');
    expect(dialog.textContent).not.toContain('phía sau:');
    expect(dialog.textContent).toContain('Đang có 1 lần chạy chờ trước lần chạy của bạn.');
    expect(dialog.textContent).not.toContain('Ngoài ra');
  });

  it('"Hủy" closes the dialog and never creates a job', async () => {
    const api = mockFetch({ 'GET /api/jobs': { body: { jobs: [activeJob({})] } } });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    await screen.findByRole('dialog');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Quét collection' })).toHaveProperty('disabled', false);
  });

  it('creates directly when the active-jobs list cannot be read (never blocks the user)', async () => {
    const api = mockFetch({ 'GET /api/jobs': new TypeError('fetch failed'), 'POST /api/jobs': { body: { id: 7 } }, 'GET /api/jobs/7': { body: JOB_DONE } });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    expect(await screen.findByText(/Đã xếp lần chạy #7/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(1);
  });

  it('the identical job already running gets no dialog: the 409 attaches to it as before', async () => {
    const api = mockFetch({
      'GET /api/jobs': { body: { jobs: [activeJob({ id: 12, payload: { handle: 'birthday', offline: false } })] } },
      'POST /api/jobs': { status: 409, body: { error: 'already running', job: { id: 12 } } },
      'GET /api/jobs/12': { body: { ...JOB_DONE, id: 12 } },
    });
    renderPageUi(h(JobLauncher, SCAN_B));
    await userEvent.click(screen.getByRole('button', { name: 'Quét collection' }));
    expect(await screen.findByText(/Đang có lần chạy #12 cùng loại/)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.callsTo('POST', '/api/jobs')).toHaveLength(1);
  });
});
