// @vitest-environment jsdom
// The impact block for every state the real flow cannot reach in a stable way (queued, stale, failed, a long table):
// drawn from static data. What matters: the words, who is told with an alert and who is not, and the way out.
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImpactView } from '@/components/features/rules-edit/review/draft-api-types';
import { ImpactPanel } from '@/components/features/rules-edit/review/impact-panel';
import type { ImpactSummary } from '@/lib/rules/edit/impact-summary';
import { renderUi } from '../ui/helpers';

const example = (n: number, done = false) => ({ handle: `product-${n}`, sku: `LP${n}`, title: `Product ${n}`, done });
const summary = (over: Partial<ImpactSummary> = {}): ImpactSummary => ({
  products: 120,
  changedProducts: 5,
  transitions: [
    { item: 'odoo_msrp', from: 'PASS', to: 'FAIL', count: 4, examples: [example(1), example(2, true), example(3), example(4), example(5), example(6)] },
    { item: 'price', from: 'PASS', to: 'MISSING', count: 1, examples: [example(7)] },
  ],
  byArea: { price: 5, name: 0, desc: 0 },
  doneAffected: 1,
  ms: 50,
  ...over,
});

function show(impact: ImpactView | null, extra: { retrying?: boolean; onRecheck?: () => void } = {}) {
  return renderUi(h(ImpactPanel, { impact, retrying: extra.retrying ?? false, onRecheck: extra.onRecheck ?? (() => {}), rechecking: false }));
}

describe('ImpactPanel', () => {
  it('waiting and running are one calm line in a polite status region (grey, no alert, no table)', () => {
    show({ status: 'queued' });
    expect(screen.getByRole('status').textContent).toContain('Đang chờ tới lượt tính…');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('running says what it does; no answer yet reads as waiting; a lost connection adds one line without alarm', () => {
    const { rerender } = show({ status: 'running' });
    expect(screen.getByRole('status').textContent).toContain('Đang thử bộ quy tắc mới trên các sản phẩm đã kiểm');
    rerender(h(ImpactPanel, { impact: null, retrying: true, onRecheck: () => {}, rechecking: false }));
    expect(screen.getByRole('status').textContent).toContain('Đang chờ tới lượt tính…');
    expect(screen.getByRole('status').textContent).toContain('Không kết nối được, đang thử lại…');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('done: the count, the Done sentence, what it is compared with, and the table with its first examples', () => {
    show({ status: 'done', summary: summary() });
    expect(screen.getByText('5 trên 120 sản phẩm đổi kết quả.')).toBeTruthy();
    expect(screen.getByText('1 sản phẩm đã ký Done và sẽ không tự đổi.')).toBeTruthy();
    expect(screen.getByText(/so bộ quy tắc mới với bộ quy tắc đang dùng, không so với kết quả đang lưu/)).toBeTruthy();
    expect(screen.getByText(/chỉ đổi theo sau khi quét hoặc kiểm tra lại/)).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Mục kiểm', 'Từ', 'Sang', 'Số sản phẩm']);
    expect(within(table).getByText('odoo_msrp')).toBeTruthy();
    expect(within(table).getByText('Không còn')).toBeTruthy();
  });

  it('done: examples open the product in a new tab, Done ones are tagged, only the first five show until asked', async () => {
    const user = userEvent.setup();
    show({ status: 'done', summary: summary() });
    const link = screen.getByRole('link', { name: /Product 1/ });
    expect(link.getAttribute('href')).toBe('/products/product-1');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(screen.getByText('Done, không tự đổi')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Product 6/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Hiện thêm 1 sản phẩm' }));
    expect(screen.getByRole('link', { name: /Product 6/ })).toBeTruthy();
  });

  it('done with no change says so and has no table', () => {
    show({ status: 'done', summary: summary({ changedProducts: 0, transitions: [], doneAffected: 0 }) });
    expect(screen.getByText('Không sản phẩm nào đổi kết quả (đã thử trên 120 sản phẩm).')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('stale: a grey notice (no alert) with the way out, which asks to check the file again', async () => {
    const onRecheck = vi.fn();
    show({ status: 'stale' }, { onRecheck });
    expect(screen.getByRole('status').textContent).toContain('Quy tắc vừa đổi ở nơi khác');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Kiểm lại tệp' }));
    expect(onRecheck).toHaveBeenCalledOnce();
  });

  it('failed: an error with the sentence of its code and the way out', async () => {
    const onRecheck = vi.fn();
    show({ status: 'failed', code: 'IMPACT_JOB_FAILED' }, { onRecheck });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Không tính được ảnh hưởng');
    expect(alert.textContent).toContain('Việc tính ảnh hưởng bị lỗi hoặc bị dừng giữa chừng');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Kiểm lại tệp' }));
    expect(onRecheck).toHaveBeenCalledOnce();
  });

  it('failed with a code nobody mapped still gets the generic sentence', () => {
    show({ status: 'failed', code: 'SOMETHING_NEW' });
    expect(screen.getByRole('alert').textContent).toContain('Bạn vẫn áp dụng được, nhưng chưa biết thay đổi này làm đổi bao nhiêu sản phẩm.');
  });

  it('failed because it was never measured (a draft applied before the job ended) is NOT an error: a neutral note', () => {
    show({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Chưa đo ảnh hưởng')).toBeTruthy();
    expect(screen.getByText(/chưa được tính cho tệp này/)).toBeTruthy();
  });
});

describe('ImpactPanel when the answer takes long', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const SLOW = 'Đang lâu hơn thường lệ';

  it('after 90 s of waiting (queued or running) a grey notice says it takes longer and offers "Kiểm lại tệp"; nothing before', async () => {
    const onRecheck = vi.fn();
    show({ status: 'running' }, { onRecheck });
    await wait(89_000);
    expect(screen.queryByText(SLOW)).toBeNull();
    await wait(2_000);
    expect(screen.getByText(SLOW)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Việc tính ảnh hưởng đang mất nhiều thời gian hơn thường lệ/)).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Kiểm lại tệp' }).click());
    expect(onRecheck).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('status').some((e) => e.textContent?.includes('Đang thử bộ quy tắc mới'))).toBe(true); // the status line is still there
  });

  it('an answer that arrives in time (or any final state) never shows it, and the timer stops with the wait', async () => {
    const view = show({ status: 'queued' });
    await wait(60_000);
    view.rerender(h(ImpactPanel, { impact: { status: 'done', summary: summary() }, retrying: false, onRecheck: () => {}, rechecking: false }));
    await wait(120_000);
    expect(screen.queryByText(SLOW)).toBeNull();
  });
});
