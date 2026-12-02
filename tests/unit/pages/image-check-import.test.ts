// @vitest-environment jsdom
// /image-check step 3 (Nhập kết quả): import every file or one, the counts, a refused import listing every problem of every
// file (nothing stored, said once), and the API's 404 / 409 answers as toasts.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BATCH, api, job, mount, resetImageCheckState, state } from './image-check-test-kit';
import { pickComboboxOption } from '../ui/helpers';
import { setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/image-check/load-image-check', () => ({ loadImageCheck: vi.fn() }));
setupVirtualViewport();

beforeEach(resetImageCheckState);

describe('step 3: Nhập kết quả', () => {
  const withResults = () => {
    state.batch = { ...BATCH, results: [{ file: 'part-1.json', bytes: 900, modified_at: '2026-12-01T10:00:00' }, { file: 'part-2.json', bytes: 800, modified_at: '2026-12-01T10:05:00' }] };
  };

  it('is disabled until Claude Code wrote a results file', async () => {
    state.batch = { ...BATCH };
    api();
    await mount();
    await screen.findByText('Đã có batch');
    expect(screen.getByRole('button', { name: 'Nhập kết quả' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Chạy bước 2 xong thì file kết quả xuất hiện ở đây.')).toBeTruthy();
  });

  it('imports every file, then shows the counts and the products that did not pass', async () => {
    withResults();
    const fetchApi = api({
      'POST /api/image-check/import': { status: 202, body: { job: { id: 11 } } },
      'GET /api/jobs/11': { body: job(11, { result: {
        message: 'Imported 3 image checks: PASS 1, FAIL 1, MANUAL 1', imported: 3, counts: { PASS: 1, FAIL: 1, MANUAL: 1 }, files: ['pop-up-christmas-cards/results/part-1.json', 'pop-up-christmas-cards/results/part-2.json'],
        issues: [{ handle: 'moose-card', sku: 'A1', status: 'FAIL', summary: 'Cover shows a reindeer' }, { handle: 'owl-card', sku: 'A2', status: 'MANUAL', summary: 'Image too dark' }],
      } }) },
    });
    await mount();
    await screen.findByText('2 file kết quả');
    expect(screen.getByRole('combobox', { name: 'File nhập' }).textContent).toBe('Tất cả 2 file');
    await userEvent.click(screen.getByRole('combobox', { name: 'File nhập' }));
    expect(screen.getByRole('option', { name: 'Tất cả 2 file' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kết quả' }));
    expect(fetchApi.callsTo('POST', '/api/image-check/import')[0]?.body).toEqual({ batch: 'pop-up-christmas-cards' });
    const counts = await screen.findByLabelText('Kết quả nhập');
    expect(counts.textContent).toContain('Đã nhập3');
    expect(counts.textContent).toContain('Lỗi1');
    expect(screen.getByRole('link', { name: 'moose-card' }).getAttribute('href')).toBe('/products/moose-card');
    expect(screen.getByText('Cover shows a reindeer')).toBeTruthy();
    expect(screen.getByText('Image too dark')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('imports only the chosen file', async () => {
    withResults();
    const fetchApi = api({ 'POST /api/image-check/import': { status: 202, body: { job: { id: 12 } } }, 'GET /api/jobs/12': { body: job(12, { status: 'running' }) } });
    await mount();
    await screen.findByText('2 file kết quả');
    await pickComboboxOption(userEvent.setup(), 'File nhập', /^part-2\.json/);
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kết quả' }));
    expect(fetchApi.callsTo('POST', '/api/image-check/import')[0]?.body).toEqual({ batch: 'pop-up-christmas-cards', file: 'part-2.json' });
  });

  it('lists every problem of every refused file, says nothing was stored, and says it once', async () => {
    withResults();
    const error = [
      'part-1.json: results.json has problems, nothing was imported:',
      '  results[0] (ghost): unknown handle',
      "  results[3] (moose-card): checks missing 'wrong_images'",
      '  results[4] (owl-card): status FAIL needs a reason',
      'part-2.json: Could not read /app/ai-queue/pop-up-christmas-cards/results/part-2.json: Unexpected end of JSON input',
    ].join('\n');
    api({ 'POST /api/image-check/import': { status: 202, body: { job: { id: 13 } } }, 'GET /api/jobs/13': { body: job(13, { status: 'failed', error }) } });
    await mount();
    await screen.findByText('2 file kết quả');
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kết quả' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('bị từ chối cả file, chưa có kết quả nào được lưu');
    const list = within(alert).getByRole('list', { name: 'Các lỗi của file kết quả' });
    expect(within(list).getAllByRole('listitem').filter((li) => li.parentElement === list)).toHaveLength(2);
    for (const line of error.split('\n')) expect(within(alert).getByText(line.trim())).toBeTruthy();
    // the progress panel says "Thất bại" and does not repeat the text
    expect(screen.getByText(/^Thất bại/)).toBeTruthy();
    expect(screen.getAllByText(/unknown handle/)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Nhập kết quả' })).toHaveProperty('disabled', false);
  });

  it('shows a 404 (no results yet) and a 409 as toasts with the API message', async () => {
    withResults();
    let answer: { status: number; body: unknown } = { status: 404, body: { error: "Batch 'pop-up-christmas-cards' has no results file yet." } };
    api({ 'POST /api/image-check/import': () => answer, 'GET /api/jobs/14': { body: job(14, { status: 'running' }) } });
    await mount();
    await screen.findByText('2 file kết quả');
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kết quả' }));
    expect(await screen.findByText('Không tạo được lần chạy nhập')).toBeTruthy();
    expect(screen.getByText("Batch 'pop-up-christmas-cards' has no results file yet.")).toBeTruthy();
    answer = { status: 409, body: { error: 'Job #14 is already running.', job: { id: 14 } } };
    await userEvent.click(screen.getByRole('button', { name: 'Nhập kết quả' }));
    expect(await screen.findByText('Đang có lần chạy nhập #14 cho collection này, theo dõi lần chạy đó')).toBeTruthy();
  });
});
