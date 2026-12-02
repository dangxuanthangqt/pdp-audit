// @vitest-environment jsdom
// /image-check: three numbered steps around one collection (layout and progress, accuracy, step 1 Chuẩn bị). Prepare ->
// job -> batch summary, the Claude Code command, the API's 409/400 answers as toasts. Step 3: image-check-import.test.ts.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ImageCheckPage from '@/app/(pages)/image-check/page';
import { AccuracyTable } from '@/components/features/image-check/accuracy-table';
import { loadImageCheck } from '@/components/features/image-check/load-image-check';
import { failed, ok } from '@/components/features/shared/load-result';
import { ACCURACY, BATCH, api, job, mount, resetImageCheckState, state } from './image-check-test-kit';
import { pickComboboxOption } from '../ui/helpers';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/image-check/load-image-check', () => ({ loadImageCheck: vi.fn() }));
setupVirtualViewport();

beforeEach(resetImageCheckState);

describe('/image-check layout', () => {
  it('lays out three numbered steps, the progress per collection and bubble, and has no serious axe violation', async () => {
    api();
    const view = await mount();
    expect(screen.getByRole('heading', { level: 1, name: 'Kiểm tra ảnh' })).toBeTruthy();
    const steps = within(screen.getByRole('list', { name: 'Các bước kiểm tra ảnh' })).getAllByRole('heading', { level: 2 });
    expect(steps.map((s) => s.textContent)).toEqual([
      expect.stringMatching(/^Bước 1\/3 · Chuẩn bị/), expect.stringMatching(/^Bước 2\/3 · Chạy \/check-images trong Claude Code/), expect.stringMatching(/^Bước 3\/3 · Nhập kết quả/),
    ]);
    expect(screen.getByText('Chưa chuẩn bị')).toBeTruthy();
    expect(screen.getByText('Chưa có file kết quả')).toBeTruthy();
    expect(screen.getByText('/check-images pop-up-christmas-cards')).toBeTruthy();
    // defaults: only changed on, bubbles off, all sentiment, no limit
    expect((screen.getByLabelText(/Chỉ sản phẩm chưa check/) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(/Gồm cả các bubble/) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Sản phẩm sentiment') as HTMLSelectElement).value).toBe('all');
    // progress
    const table = screen.getByRole('table', { name: 'Tiến độ kiểm tra ảnh của collection và các bubble' });
    expect(within(table).getByRole('rowheader', { name: /Santa/ })).toBeTruthy();
    expect(within(table).getByText(/Chưa kiểm tra collection này/)).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Đã check ảnh trong santa-cards' }).getAttribute('aria-valuenow')).toBe('6');
    expect(within(screen.getByRole('list', { name: 'Các bước kiểm tra ảnh' }).parentElement!).getByText('Chờ check · sentiment').nextElementSibling?.textContent).toBe('4');
    // accuracy
    const accuracy = screen.getByRole('table', { name: /Số đánh giá Đúng và Sai/ });
    expect(within(accuracy).getByRole('rowheader', { name: 'v1-1a2b3c4d' })).toBeTruthy();
    expect(within(accuracy).getByText('80%')).toBeTruthy();
    expect(within(accuracy).getByRole('rowheader', { name: /Không có phiên bản/ })).toBeTruthy();
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('the command follows the chosen collection, and the copy button copies it', async () => {
    api();
    await mount();
    const user = userEvent.setup();
    await pickComboboxOption(user, 'Collection', /^Holiday Card Packs \(holiday-card-packs\)/);
    expect(screen.getByText('/check-images holiday-card-packs')).toBeTruthy();
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).includes('collection=holiday-card-packs'))).toBe(true));
    await user.click(screen.getByRole('button', { name: 'Sao chép lệnh /check-images holiday-card-packs' }));
    expect(await navigator.clipboard.readText()).toBe('/check-images holiday-card-packs');
    expect(await screen.findByText('Đã sao chép lệnh')).toBeTruthy();
  });

  it('says in words when no collection is scanned yet, and when a load fails', async () => {
    vi.mocked(loadImageCheck).mockResolvedValue(ok({ collections: [], initial: null, accuracy: [] }));
    api();
    renderPageUi(h('div', null, await ImageCheckPage({ searchParams: Promise.resolve({}) })));
    expect(screen.getByText('Chưa có collection nào được kiểm tra')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mở Nguồn dữ liệu · Lần chạy' }).getAttribute('href')).toBe('/sources');
    expect(screen.getByText(/Chưa có đánh giá Đúng\/Sai nào/)).toBeTruthy();
    vi.mocked(loadImageCheck).mockResolvedValue(failed(new Error('no such table: image_checks')));
    renderPageUi(h('div', null, await ImageCheckPage({ searchParams: Promise.resolve({}) })));
    expect(screen.getByText('no such table: image_checks')).toBeTruthy();
  });

  it('shows an accuracy table row without per-check verdicts as dashes', () => {
    renderPageUi(h(AccuracyTable, { rows: [ACCURACY[1]!] }));
    expect(screen.getAllByText('–')).toHaveLength(6);
  });
});

describe('step 1: Chuẩn bị', () => {
  it('posts the chosen scope, follows the job and then shows the batch summary and what was skipped', async () => {
    const fetchApi = api({
      'POST /api/image-check/prepare': { status: 202, body: { job: { id: 5 } } },
      'GET /api/jobs/5': () => {
        state.batch = { ...BATCH };
        return { body: job(5, { result: { message: 'Prepared 18 products', collection: 'pop-up-christmas-cards', products: 18, image_error_count: 2, skipped: { done: 3, already_checked: 19, configuration: 0, no_images: 0 } } }) };
      },
    });
    await mount();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText(/Gồm cả các bubble/));
    await user.selectOptions(screen.getByLabelText('Sản phẩm sentiment'), 'exclude');
    await user.type(screen.getByLabelText(/Tối đa/), '25');
    await user.click(screen.getByRole('button', { name: 'Chuẩn bị' }));
    expect(fetchApi.callsTo('POST', '/api/image-check/prepare')[0]?.body).toEqual({ collection: 'pop-up-christmas-cards', bubbles: true, onlyChanged: true, sentiment: 'exclude', limit: 25 });
    expect(await screen.findByText(/^Hoàn tất/)).toBeTruthy();
    const summary = await screen.findByLabelText('Tóm tắt batch');
    expect(summary.textContent).toContain('18');
    expect(summary.textContent).toContain('54');
    expect(summary.textContent).toContain('Part cho sub-agent2');
    expect(screen.getByText('Đã có batch')).toBeTruthy();
    expect(screen.getByText(/Batch mới của pop-up-christmas-cards có 18 sản phẩm\. Bỏ qua: 3 đã Done, 19 đã check, chưa đổi\./)).toBeTruthy();
    expect(screen.getByText(/2 ảnh không tải được/)).toBeTruthy();
    expect(screen.getByText('Batch chia 2 part, mỗi part một sub-agent chạy song song.')).toBeTruthy();
  });

  it('refuses a bad maximum without calling the API', async () => {
    const fetchApi = api();
    await mount();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Tối đa/), '0');
    await user.click(screen.getByRole('button', { name: 'Chuẩn bị' }));
    expect(screen.getByRole('alert').textContent).toContain('số nguyên từ 1 đến 10,000');
    expect(fetchApi.callsTo('POST', '/api/image-check/prepare')).toHaveLength(0);
  });

  it('follows the job that already runs on a 409, and toasts a 400 with the API message', async () => {
    const fetchApi = api({
      'POST /api/image-check/prepare': () => ({ status: 409, body: { error: 'Job #9 (image-prepare) is already running.', job: { id: 9 } } }),
      'GET /api/jobs/9': { body: job(9, { status: 'running', progress_current: 2, progress_total: 10, progress_message: 'Downloading images' }) },
    });
    await mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Chuẩn bị' }));
    expect(await screen.findByText('Đang có lần chạy chuẩn bị #9 cho collection này, theo dõi lần chạy đó')).toBeTruthy();
    expect(await screen.findByRole('progressbar', { name: 'Tiến độ lần chạy #9' })).toBeTruthy();
    expect(fetchApi.callsTo('GET', '/api/jobs/9').length).toBeGreaterThan(0);
  });

  it('shows a 400 answer as an error toast and keeps the form usable', async () => {
    api({ 'POST /api/image-check/prepare': { status: 400, body: { error: 'limit: Too small' } } });
    await mount();
    await userEvent.click(screen.getByRole('button', { name: 'Chuẩn bị' }));
    expect(await screen.findByText('Không tạo được lần chạy chuẩn bị')).toBeTruthy();
    expect(screen.getByText('limit: Too small')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chuẩn bị' })).toHaveProperty('disabled', false);
  });
});

