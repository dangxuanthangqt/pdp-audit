// @vitest-environment jsdom
// The detail line inside the two places a running job is drawn: the global strip and the collection panel (JobProgress).
import { act, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobProgress } from '@/components/jobs/job-progress';
import { GlobalJobStrip } from '@/components/shell/global-job-strip';
import type { JobSnapshot } from '@/lib/ui/job-snapshot';
import { renderUi } from './helpers';

// One stable router object: the strip's polling effect depends on it.
const nav = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => nav }));

const NOW = new Date('2026-12-03T10:10:00').getTime();
const DETAIL = JSON.stringify({ v: 1, handle: 'woodland-pack', sku: 'VB2', source: 'network', outcome: 'ok', done: 120, errors: 0, flash_sale: 4, not_in_odoo: 1 });
const stripRow = (over: Record<string, unknown>) => ({
  id: 1, type: 'scan', status: 'running', payload: { handle: 'valentines-day' }, progress_current: 120, progress_total: 600,
  progress_message: null, created_at: '2026-12-03T10:00:00', started_at: '2026-12-03T10:00:00', heartbeat_at: null,
  finished_at: null, error: null, result: null, ...over,
});

beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderStrip(jobs: object[]) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ jobs }), { status: 200 })));
  const view = renderUi(h(GlobalJobStrip));
  await act(() => vi.advanceTimersByTimeAsync(0));
  return view;
}

describe('GlobalJobStrip detail line', () => {
  it('shows the running scan detail with the speed since it started (120 products in 10 min = 12/min)', async () => {
    const { container } = await renderStrip([stripRow({ progress_message: DETAIL })]);
    const lines = [...container.querySelectorAll('li p')].map((p) => p.textContent);
    expect(lines).toEqual(['woodland-pack · VB2 · tải mới', 'Xong 120 · Lỗi 0 · Flash Sale 4 · Không có trong Odoo 1 · 12 sản phẩm/phút']);
  });

  it('shows another job type plain message as text on the first line', async () => {
    const { container } = await renderStrip([stripRow({ id: 2, type: 'season', payload: {}, progress_message: 'Collection list 2/5: xmas' })]);
    expect([...container.querySelectorAll('li p')].map((p) => p.textContent)).toEqual(['Collection list 2/5: xmas', '']);
  });

  it('draws no detail area for a queued job', async () => {
    const { container } = await renderStrip([stripRow({ status: 'queued', started_at: null, progress_message: DETAIL })]);
    expect(container.querySelectorAll('li p')).toHaveLength(0);
  });
});

describe('JobProgress detail line', () => {
  const snap = (over: Partial<JobSnapshot>): JobSnapshot => ({ id: 7, status: 'running', progress_current: 120, progress_total: 600, progress_message: null, error: null, ...over });
  const render = async (job: JobSnapshot) => {
    const view = renderUi(h(JobProgress, { jobId: 7, fetchJob: vi.fn().mockResolvedValue(job) }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    return view;
  };

  it('shows the scan detail while running, and a plain message as it did before', async () => {
    await render(snap({ progress_message: DETAIL }));
    expect(screen.getByText('woodland-pack · VB2 · tải mới')).toBeTruthy();
    expect(screen.getByText('Xong 120 · Lỗi 0 · Flash Sale 4 · Không có trong Odoo 1')).toBeTruthy();
  });

  it('shows a plain message', async () => {
    await render(snap({ progress_message: 'Bước 3/6' }));
    expect(screen.getByText('Bước 3/6')).toBeTruthy();
  });

  it('does not show the last product once the job is done (the result block carries the summary)', async () => {
    await render(snap({ status: 'done', progress_current: 600, progress_message: DETAIL }));
    expect(screen.queryByText(/woodland-pack/)).toBeNull();
  });
});
