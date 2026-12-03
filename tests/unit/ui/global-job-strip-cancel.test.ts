// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalJobStrip } from '@/components/shell/global-job-strip';
import { STOP_GRACE_MS } from '@/components/shell/use-active-jobs';
import { renderUi } from './helpers';

const nav = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => nav }));

const NOW = new Date('2026-12-03T10:10:00').getTime();
const row = (over: Record<string, unknown>) => ({
  id: 1, type: 'scan', status: 'running', payload: { handle: 'valentines-day' }, progress_current: 120, progress_total: 600,
  progress_message: null, created_at: '2026-12-03T10:00:00', started_at: '2026-12-03T10:00:00', heartbeat_at: null,
  finished_at: null, error: null, result: null, ...over,
});
const poll = (ms = 2000) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GlobalJobStrip cancel', () => {
  /** GET /api/jobs answers `state.list` (change it between polls); POST /api/jobs/:id/cancel answers `cancelStatus`. */
  function api(initial: object[], cancelStatus = 200) {
    const state = { list: initial, cancelStatus };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'POST') return new Response(JSON.stringify({}), { status: state.cancelStatus });
      expect(url).toContain('/api/jobs?');
      return new Response(JSON.stringify({ jobs: state.list }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    return { state, posts: () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([url]) => String(url)) };
  }
  const queued = (id: number, over: Record<string, unknown> = {}) => row({ id, status: 'queued', started_at: null, progress_current: 0, progress_total: null, payload: { handle: `h${id}` }, ...over });
  const click = async (name: string | RegExp) => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name }));
      await vi.advanceTimersByTimeAsync(0);
    });
  };

  it('cancels a queued job at once, without a confirmation, and re-reads the list', async () => {
    const server = api([row({}), queued(2)]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    server.state.list = [row({})];
    await click('Huỷ lần chạy #2');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(server.posts()).toEqual(['/api/jobs/2/cancel']);
    expect(screen.getAllByRole('listitem')).toHaveLength(1); // the JOBS_CHANGED_EVENT read dropped it: no "stopping" for a queued job
    expect(screen.queryByText('Đang dừng…')).toBeNull();
  });

  it('asks before cancelling a running job (keep = nothing sent), then shows "Đang dừng…" without a button until the grace time ends', async () => {
    const server = api([row({}), queued(2)]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    await click('Huỷ lần chạy #1');
    expect(screen.getByRole('dialog').textContent).toContain('Kiểm tra collection valentines-day');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Giữ lại, cho chạy tiếp' }));
    await click('Giữ lại, cho chạy tiếp');
    expect(server.posts()).toEqual([]);

    server.state.list = [queued(2)]; // the database no longer has #1 as running
    await click('Huỷ lần chạy #1');
    await click('Huỷ lần chạy');
    expect(server.posts()).toEqual(['/api/jobs/1/cancel']);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]!.textContent).toBe('Kiểm tra collectionvalentines-dayĐang dừng…');
    expect(screen.queryByRole('button', { name: 'Huỷ lần chạy #1' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Huỷ lần chạy #2' })).toBeTruthy();

    await poll(STOP_GRACE_MS - 1);
    expect(screen.queryByText('Đang dừng…')).toBeTruthy();
    await poll(1);
    expect(screen.queryByText('Đang dừng…')).toBeNull();
  });

  it('drops "Đang dừng…" as soon as another job is seen running (the worker took the next one)', async () => {
    const server = api([row({}), queued(2)]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    server.state.list = [queued(2)];
    await click('Huỷ lần chạy #1');
    await click('Huỷ lần chạy');
    expect(screen.queryByText('Đang dừng…')).toBeTruthy();
    server.state.list = [row({ id: 2, payload: { handle: 'h2' } })];
    await poll();
    expect(screen.queryByText('Đang dừng…')).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('has no cancel button for a running job that must not be cancelled (odoo-load) but has one when it is only waiting', async () => {
    api([row({ id: 5, type: 'odoo-load', payload: {} }), queued(6, { type: 'odoo-load', payload: {} })]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    expect(screen.queryByRole('button', { name: 'Huỷ lần chạy #5' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Huỷ lần chạy #6' })).toBeTruthy();
  });

  it('tells the user when the job had already ended (409) and when the call fails, and shows no "stopping" row', async () => {
    const server = api([row({})]);
    renderUi(h(GlobalJobStrip));
    await poll(0);
    server.state.cancelStatus = 409;
    await click('Huỷ lần chạy #1');
    await click('Huỷ lần chạy');
    expect(screen.getAllByText('Lần chạy #1 đã kết thúc hoặc không huỷ được nữa.').length).toBeGreaterThan(0);
    server.state.cancelStatus = 503;
    await click('Huỷ lần chạy #1');
    await click('Huỷ lần chạy');
    expect(screen.getAllByText('Không huỷ được lần chạy #1. Thử lại sau ít phút.').length).toBeGreaterThan(0);
    expect(screen.queryByText('Đang dừng…')).toBeNull();
  });
});
