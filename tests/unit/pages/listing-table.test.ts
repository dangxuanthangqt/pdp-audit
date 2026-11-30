// @vitest-environment jsdom
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ListingTable } from '@/components/features/listing/listing-table';
import type { ProductView } from '@/lib/views/types';
import { mockFetch } from './fetch-mock';
import { goldenProducts } from './fixtures';
import { router } from './navigation-mock';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(2000);

/** First products that have both a problem row and a quiet row, so folding and review both have something to act on. */
const sample = (n = 6): ProductView[] => goldenProducts(111).filter((p) => p.worst !== 'PASS' && p.rows.some((r) => r.status === 'PASS' || r.status === 'SKIPPED')).slice(0, n);
const show = (products: ProductView[], showDone = false) => renderPageUi(h(ListingTable, { products, showDone, label: 'Sản phẩm của collection test' }));
/** Check-row checkboxes (not the product rows, and not the "N check đạt" summary rows). */
const checkBoxes = () => screen.getAllByRole('checkbox', { name: /^Chọn .+ của / }).filter((b) => !/check đạt của/.test(b.getAttribute('aria-label')!));

describe('ListingTable: layout and accessibility', () => {
  it('renders one header row per product and folds the passing checks into a summary row', () => {
    const products = sample();
    show(products);
    expect(screen.getByRole('table', { name: 'Sản phẩm của collection test' })).toBeTruthy();
    expect(screen.getByRole('link', { name: products[0]!.title })).toHaveProperty('href', expect.stringContaining(`/products/${products[0]!.handle}`));
    expect(screen.getAllByRole('button', { name: /check đạt hoặc không áp dụng/ }).length).toBeGreaterThan(0);
    // every shown check row says its result in words, not by colour alone
    expect(screen.getAllByText(/^(Lỗi|Kiểm thủ công|Thiếu tham chiếu)$/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lỗi', { selector: '[data-status]' }).length).toBeGreaterThan(0);
  });

  it('expands and folds the passing rows of one product with the summary button', async () => {
    show(sample());
    const first = screen.getAllByRole('button', { name: /check đạt hoặc không áp dụng, bấm để hiện/ })[0]!;
    expect(first.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(first);
    const open = screen.getAllByRole('button', { name: /^Ẩn \d+ check đạt/ })[0]!;
    expect(open.getAttribute('aria-expanded')).toBe('true');
    await userEvent.click(open);
    expect(screen.getAllByRole('button', { name: /bấm để hiện/ })[0]!.getAttribute('aria-expanded')).toBe('false');
  });

  it('the collapse switch shows every row when turned off and is remembered', async () => {
    window.localStorage.clear();
    show(sample());
    expect(screen.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' })).toHaveProperty('checked', true);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' }));
    expect(screen.queryByRole('button', { name: /check đạt hoặc không áp dụng/ })).toBeNull();
    expect(window.localStorage.getItem('pdp-audit:collapse-pass')).toBe('0');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' }));
    window.localStorage.clear();
  });

  it('has no serious or critical axe violations', async () => {
    const view = show(sample());
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('shows a helpful empty state when no product matches', () => {
    show([]);
    expect(screen.getByRole('heading', { name: 'Không có sản phẩm nào khớp bộ lọc' })).toBeTruthy();
  });
});

describe('ListingTable: review, note and Done actions', () => {
  it('saves a review through the API with the product key, handle and item, then shows it and a toast', async () => {
    const products = sample();
    const api = mockFetch({ 'POST /api/reviews': { body: { ok: true } } });
    show(products);
    const firstCheck = products[0]!.rows.find((r) => r.status !== 'PASS' && r.status !== 'SKIPPED')!;
    const select = screen.getByRole('combobox', { name: `Review cho ${firstCheck.label} của ${products[0]!.title}` });
    await userEvent.selectOptions(select, 'NEEDS_FIX');
    await waitFor(() => expect(api.callsTo('POST', '/api/reviews')).toHaveLength(1));
    expect(api.calls[0]!.body).toEqual({ key: products[0]!.key, handle: products[0]!.handle, item: firstCheck.item, review_status: 'NEEDS_FIX' });
    await waitFor(() => expect(screen.getByText('Đã lưu review')).toBeTruthy());
    expect((select as HTMLSelectElement).value).toBe('NEEDS_FIX');
  });

  it('on an API error the review reverts, the reason is in an error toast, and nothing is claimed as saved', async () => {
    const products = sample();
    mockFetch({ 'POST /api/reviews': { status: 500, body: { error: 'database is locked' } } });
    show(products);
    const firstCheck = products[0]!.rows.find((r) => r.status !== 'PASS' && r.status !== 'SKIPPED')!;
    const select = screen.getByRole('combobox', { name: `Review cho ${firstCheck.label} của ${products[0]!.title}` });
    await userEvent.selectOptions(select, 'OK');
    await waitFor(() => expect(screen.getByText('database is locked')).toBeTruthy());
    expect((select as HTMLSelectElement).value).toBe('');
    expect(screen.queryByText('Đã lưu review')).toBeNull();
  });

  it('autosaves a note on blur, and a failed save keeps the typed text and says so', async () => {
    const products = sample();
    const api = mockFetch({ 'POST /api/reviews': () => ({ status: 503, body: { error: 'busy' } }) });
    show(products);
    const firstCheck = products[0]!.rows.find((r) => r.status !== 'PASS' && r.status !== 'SKIPPED')!;
    const note = screen.getByRole('textbox', { name: `Ghi chú cho ${firstCheck.label} của ${products[0]!.title}` });
    await userEvent.type(note, 'ask Vi about this price');
    await userEvent.tab();
    await waitFor(() => expect(api.callsTo('POST', '/api/reviews')).toHaveLength(1));
    expect(api.calls[0]!.body).toMatchObject({ item: firstCheck.item, note: 'ask Vi about this price' });
    await waitFor(() => expect(screen.getByText(/Chưa lưu được, nội dung vẫn còn trong ô/)).toBeTruthy());
    expect((note as HTMLInputElement).value).toBe('ask Vi about this price');
  });

  it('Done hides the product at once, calls the API with the note and refreshes the page', async () => {
    const products = sample();
    const api = mockFetch({ 'POST /api/signoffs': { body: { ok: true, done: 1 } } });
    show(products);
    await userEvent.type(screen.getByRole('textbox', { name: `Ghi chú khi Done cho ${products[0]!.title}` }), 'checked with Vi');
    const doneButtons = screen.getAllByRole('button', { name: 'Done' });
    await userEvent.click(doneButtons[0]!);
    await waitFor(() => expect(api.callsTo('POST', '/api/signoffs')).toHaveLength(1));
    expect(api.calls[0]!.body).toEqual({ action: 'done', handles: [products[0]!.handle], note: 'checked with Vi' });
    await waitFor(() => expect(screen.queryByRole('link', { name: products[0]!.title })).toBeNull());
    expect(router.refresh).toHaveBeenCalled();
  });

  it('a failed Done keeps the product, the typed note and shows the reason', async () => {
    const products = sample();
    mockFetch({ 'POST /api/signoffs': { status: 500, body: { error: 'cannot write signoff' } } });
    show(products);
    const note = screen.getByRole('textbox', { name: `Ghi chú khi Done cho ${products[0]!.title}` });
    await userEvent.type(note, 'keep me');
    await userEvent.click(screen.getAllByRole('button', { name: 'Done' })[0]!);
    await waitFor(() => expect(screen.getByText('cannot write signoff')).toBeTruthy());
    expect(screen.getByRole('link', { name: products[0]!.title })).toBeTruthy();
    expect((note as HTMLInputElement).value).toBe('keep me');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('Undo Done asks for confirmation first', async () => {
    const products = sample().map((p, i) => (i === 0 ? { ...p, done: { sku: p.key, done_at: '2026-11-17T10:00:00', note: 'ok', fingerprint_hash: 'x', snapshot: '{}', reopened_at: null, reopen_diff: [], active: true } } : p));
    const api = mockFetch({ 'POST /api/signoffs': { body: { ok: true } } });
    show(products, true);
    await userEvent.click(screen.getByRole('button', { name: 'Hoàn tác Done' }));
    expect(api.calls).toHaveLength(0);
    const dialog = screen.getByRole('dialog', { name: 'Hoàn tác Done?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hoàn tác Done' }));
    await waitFor(() => expect(api.callsTo('POST', '/api/signoffs')).toHaveLength(1));
    expect(api.calls[0]!.body).toEqual({ action: 'undo', key: products[0]!.key, handle: products[0]!.handle });
  });
});

describe('ListingTable: bulk actions', () => {
  it('sets one review status on every selected check row in a single call', async () => {
    const products = sample();
    const api = mockFetch({ 'POST /api/reviews/bulk': { body: { ok: true, updated: 2 } } });
    show(products);
    const boxes = checkBoxes();
    await userEvent.click(boxes[0]!);
    await userEvent.click(boxes[1]!);
    expect(screen.getByRole('region', { name: 'Thao tác hàng loạt' })).toBeTruthy();
    expect(screen.getAllByRole('status').some((s) => s.textContent === 'Đã chọn 2 dòng')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: /^Review: Ổn/ }));
    await waitFor(() => expect(api.callsTo('POST', '/api/reviews/bulk')).toHaveLength(1));
    const body = api.calls[0]!.body as { rows: { key: string; handle: string; item: string }[]; review_status: string };
    expect(body.review_status).toBe('OK');
    expect(body.rows).toHaveLength(2);
    expect(body.rows.every((r) => r.key && r.handle && r.item)).toBe(true);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Thao tác hàng loạt' })).toBeNull());
  });

  it('keeps the selection when the bulk call fails so the user can retry', async () => {
    mockFetch({ 'POST /api/reviews/bulk': { status: 500, body: { error: 'bulk failed' } } });
    show(sample());
    await userEvent.click(checkBoxes()[0]!);
    await userEvent.click(screen.getByRole('button', { name: /^Review: Cần sửa/ }));
    await waitFor(() => expect(screen.getByText('bulk failed')).toBeTruthy());
    expect(screen.getByRole('region', { name: 'Thao tác hàng loạt' })).toBeTruthy();
  });

  it('offers Done for selected products', async () => {
    const products = sample();
    const api = mockFetch({ 'POST /api/signoffs': { body: { ok: true, done: 2 } } });
    show(products);
    await userEvent.click(screen.getByRole('checkbox', { name: `Chọn ${products[0]!.title}` }));
    await userEvent.click(screen.getByRole('checkbox', { name: `Chọn ${products[1]!.title}` }));
    await userEvent.click(screen.getByRole('button', { name: /^Đánh dấu Done \(2 sản phẩm\)/ }));
    await waitFor(() => expect(api.callsTo('POST', '/api/signoffs')).toHaveLength(1));
    expect(api.calls[0]!.body).toEqual({ action: 'done', handles: [products[0]!.handle, products[1]!.handle] });
  });
});

describe('ListingTable: speed', () => {
  it('500 products x 17 rows: applying a filter (new rows) and toggling the fold each take under 200 ms', async () => {
    const all = goldenProducts(500);
    expect(all.reduce((n, p) => n + p.rows.length, 0)).toBe(500 * 17);
    window.localStorage.clear();
    const view = show(all);
    const filtered = all.filter((p) => p.worst === 'FAIL');
    expect(filtered.length).toBeGreaterThan(10);

    let t0 = performance.now();
    view.rerender(h(ToastProvider, null, h(ListingTable, { products: filtered, showDone: false, label: 'Sản phẩm của collection test' })));
    await act(async () => {});
    const filterMs = performance.now() - t0;

    t0 = performance.now();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Thu gọn các dòng đạt' }));
    const foldMs = performance.now() - t0;
    console.info(`[perf] 500x17 filter re-render ${filterMs.toFixed(0)} ms, fold toggle ${foldMs.toFixed(0)} ms (jsdom)`);
    expect(filterMs).toBeLessThan(200);
    expect(foldMs).toBeLessThan(200);
    expect(document.querySelectorAll('tbody tr[data-row]').length).toBeLessThan(200);
    window.localStorage.clear();
  });

  it('renders only a window of the rows for the full 500 x 17 listing', () => {
    show(goldenProducts(500));
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toMatch(/^\d{4,}$/);
    expect(document.querySelectorAll('tbody tr[data-row]').length).toBeLessThan(200);
  });
});
