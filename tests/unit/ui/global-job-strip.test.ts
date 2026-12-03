// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalJobStrip } from '@/components/shell/global-job-strip';
import { JOBS_CHANGED_EVENT } from '@/lib/ui/jobs-ahead';
import { renderUi } from './helpers';

const nav = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => nav }));

const NOW = new Date('2026-12-03T10:10:00').getTime();
const row = (over: Record<string, unknown>) => ({
  id: 1, type: 'scan', status: 'running', payload: { handle: 'valentines-day' }, progress_current: 120, progress_total: 600,
  progress_message: null, created_at: '2026-12-03T10:00:00', started_at: '2026-12-03T10:00:00', heartbeat_at: null,
  finished_at: null, error: null, result: null, ...over,
});

/** The next answers of GET /api/jobs, in order (the last one repeats). `null` = the API fails. */
function answers(...list: (object[] | null)[]) {
  let i = 0;
  const fetchMock = vi.fn(async () => {
    const next = list[Math.min(i++, list.length - 1)];
    return next ? new Response(JSON.stringify({ jobs: next }), { status: 200 }) : new Response('{}', { status: 503 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const poll = (ms = 2000) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  nav.refresh.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GlobalJobStrip', () => {
  it('lists the running job with count, run time and time left, then the queued one marked as waiting, running first', async () => {
    const fetchMock = answers([row({ id: 9, type: 'check', status: 'queued', payload: { handle: 'later' }, started_at: null, progress_current: 0, progress_total: null }), row({})]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(fetchMock).toHaveBeenCalledWith('/api/jobs?status=running,queued&limit=200', expect.anything());
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([
      'Kiểm tra collectionvalentines-dayĐang chạy · 120/600Đã chạy 10 phútCòn khoảng 40 phútHuỷ lần chạy',
      'Kiểm tra lại collectionlaterĐang chờHuỷ lần chạy',
    ]);
    expect(screen.getByRole('link', { name: /valentines-day/ }).getAttribute('href')).toBe('/collections/valentines-day');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('120');
  });

  it('links a job with no handle to the jobs page and collapses rows beyond three into "+N"', async () => {
    answers([
      row({ id: 1, type: 'catalog', payload: {}, progress_total: null }),
      ...[2, 3, 4, 5].map((id) => row({ id, status: 'queued', started_at: null, progress_current: 0, progress_total: null })),
    ]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(screen.getByRole('link', { name: /Làm mới sản phẩm trên site/ }).getAttribute('href')).toBe('/sources');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('+2 lần chạy nữa đang chờ')).toBeTruthy();
  });

  it('draws nothing while no job is unfinished', async () => {
    answers([]);
    const { container } = renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(container.querySelector('section')).toBeNull();
  });

  it('refreshes the page once when the running job leaves the list, and the strip empties', async () => {
    answers([row({})], [row({})], []);
    const { container } = renderUi(h(GlobalJobStrip));
    await poll(0);
    await poll();
    expect(nav.refresh).not.toHaveBeenCalled();
    await poll();
    await poll();
    expect(nav.refresh).toHaveBeenCalledTimes(1);
    expect(container.querySelector('section')).toBeNull();
  });

  it('keeps the last list through four failed reads and hides at the fifth; a good read brings it back', async () => {
    answers([row({})], null, null, null, null, null, [row({})]);
    const { container } = renderUi(h(GlobalJobStrip));
    await poll(0);
    for (let i = 0; i < 4; i += 1) {
      await poll();
      expect(container.querySelector('section')).not.toBeNull();
    }
    await poll();
    expect(container.querySelector('section')).toBeNull();
    await poll(10_000); // nothing to show any more: the idle interval
    expect(container.querySelector('section')).not.toBeNull();
    expect(nav.refresh).not.toHaveBeenCalled(); // a failed read is not "the job ended"
  });
});

describe('GlobalJobStrip clock and polling', () => {
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  afterEach(() => setHidden(false));

  it('measures run time and time left in the server clock: a server in another time zone than the browser still gives 10 minutes', async () => {
    // started 17:00 and "now" 17:10 on the server's clock; the (fake) browser clock reads 10:10 local, hours apart.
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ jobs: [row({ started_at: '2026-12-03T17:00:00' })], server_now: '2026-12-03T17:10:00' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(screen.getByRole('listitem').textContent).toBe('Kiểm tra collectionvalentines-dayĐang chạy · 120/600Đã chạy 10 phútCòn khoảng 40 phútHuỷ lần chạy');
  });

  it('reads every 2 s while a job is unfinished and every 10 s while there is none', async () => {
    const busy = answers([row({})]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    await poll(2000);
    await poll(2000);
    expect(busy).toHaveBeenCalledTimes(3);
    cleanup();

    const idle = answers([]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    await poll(9_999);
    expect(idle).toHaveBeenCalledTimes(1);
    await poll(1);
    expect(idle).toHaveBeenCalledTimes(2);
  });

  it('does not read while the tab is hidden, and reads at once when it is visible again', async () => {
    const fetchMock = answers([row({})]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setHidden(true);
    await poll(30_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setHidden(false);
    await poll(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await poll(2000); // and the 2 s rhythm carries on
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('reads at once when a job was just created, instead of waiting for the idle interval', async () => {
    const fetchMock = answers([], [row({})]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(screen.queryByRole('listitem')).toBeNull();
    window.dispatchEvent(new Event(JOBS_CHANGED_EVENT));
    await poll(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });
});
