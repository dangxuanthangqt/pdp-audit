// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { repeatRows } from './fixture-rows';
import { FilterableSelectionDemo, TestTable } from './harness';
import { renderUi } from './helpers';

const VIEWPORT = 440;
const bodyRows = () => Array.from(document.querySelectorAll<HTMLElement>('tbody tr[data-row]'));

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
});
afterEach(() => vi.restoreAllMocks());

describe('DataTable: selection follows the data (W7)', () => {
  it('drops selected ids that left the data, reports it, and the bulk bar acts on visible rows only', async () => {
    const onAction = vi.fn();
    const onSelection = vi.fn();
    renderUi(h(FilterableSelectionDemo, { all: repeatRows(20), onAction, onSelection }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' }));
    expect(screen.getByRole('status').textContent).toBe('Đã chọn 20 dòng');

    await userEvent.click(screen.getByRole('button', { name: 'Lọc 5 dòng' }));
    expect(screen.getByRole('status').textContent).toBe('Đã chọn 5 dòng');
    expect(Object.keys(onSelection.mock.lastCall![0] as object).sort()).toEqual(['0', '1', '2', '3', '4']);
    expect(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' })).toHaveProperty('checked', true);

    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu Ổn' }));
    expect(onAction).toHaveBeenCalledOnce();
    expect((onAction.mock.lastCall![0] as string[]).sort()).toEqual(['0', '1', '2', '3', '4']);
  });

  it('does not bring a hidden selection back when the rows return', async () => {
    renderUi(h(FilterableSelectionDemo, { all: repeatRows(20), onAction: vi.fn() }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lọc 5 dòng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hiện tất cả' }));
    expect(screen.getByRole('status').textContent).toBe('Đã chọn 5 dòng');
    expect(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' })).toHaveProperty('indeterminate', true);
  });

  it('prunes an uncontrolled selection too, and stays quiet when nothing left', async () => {
    const onChange = vi.fn();
    const all = repeatRows(10);
    const table = (rows: typeof all) => h(ToastProvider, null, h(TestTable, { data: rows, enableSelection: true, onRowSelectionChange: onChange }));
    const view = render(table(all));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' }));
    onChange.mockClear();
    view.rerender(table([...all].reverse())); // same ids, new order: nothing to prune
    expect(onChange).not.toHaveBeenCalled();
    view.rerender(table(all.slice(0, 3)));
    expect(onChange).toHaveBeenCalledOnce();
    expect(Object.keys(onChange.mock.lastCall![0] as object).sort()).toEqual(['0', '1', '2']);
  });
});

// jsdom has no layout: report a height per row from its data-index, like a browser would measure it.
function mockRowHeights(heightOf: (index: number) => number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = this.getAttribute('data-index');
    const height = index === null ? 0 : heightOf(Number(index));
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: height, width: 0, height, toJSON: () => ({}) };
  });
}
const spacerHeights = () => Array.from(document.querySelectorAll<HTMLElement>('tbody tr[aria-hidden="true"]')).map((tr) => Number.parseFloat(tr.style.height));

describe('DataTable: variable row heights are measured, not assumed (W9)', () => {
  const tall = (i: number) => (i % 3 === 0 ? 160 : 48);

  it('10,000 mixed-height rows still render a window of fewer than 200 DOM rows', () => {
    mockRowHeights(tall);
    renderUi(h(TestTable, { data: repeatRows(10_000) }));
    expect(bodyRows().length).toBeGreaterThan(5);
    expect(bodyRows().length).toBeLessThan(200);
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toBe('10001');
  });

  /** Scroll height as the table reports it: both spacer rows plus the heights of the rendered rows. */
  const totalHeight = (heightOf: (i: number) => number) =>
    spacerHeights().reduce((sum, v) => sum + v, 0) + bodyRows().reduce((sum, r) => sum + heightOf(Number(r.getAttribute('data-index'))), 0);

  it('uses the measured heights for the window: taller rows -> fewer rows rendered', () => {
    mockRowHeights(() => 48);
    const { unmount } = renderUi(h(TestTable, { data: repeatRows(10_000) }));
    const uniform = bodyRows().length;
    expect(totalHeight(() => 48)).toBe(10_000 * 48); // rows as tall as the estimate: scroll height unchanged
    unmount();
    mockRowHeights(() => 160);
    renderUi(h(TestTable, { data: repeatRows(10_000) }));
    expect(bodyRows().length).toBeLessThan(uniform);
  });

  it('feeds measured heights into the scroll height (mixed heights)', () => {
    mockRowHeights(tall);
    renderUi(h(TestTable, { data: repeatRows(10_000) }));
    const indexes = bodyRows().map((r) => Number(r.getAttribute('data-index')));
    expect(indexes[0]).toBe(0);
    expect(indexes.some((i) => tall(i) === 160)).toBe(true);
    // every rendered tall row adds (160 - 48) px over the all-estimate height, so the table is taller than estimated
    expect(totalHeight(tall)).toBeGreaterThanOrEqual(10_000 * 48 + 112 * indexes.filter((i) => tall(i) === 160).length);
  });

  it('does not clip row content: no overflow-hidden cell, no line clamp, full text stays in the DOM', () => {
    const long = 'Lý do rất dài '.repeat(40).trim();
    renderUi(h(TestTable, { data: [{ ...repeatRows(1)[0]!, reason: long }] }));
    const cell = bodyRows()[0]!.querySelectorAll('td')[3]!;
    expect(cell.textContent).toBe(long);
    expect(cell.className).not.toMatch(/overflow-hidden/);
    expect(cell.innerHTML).not.toMatch(/line-clamp/);
    expect(bodyRows()[0]!.style.maxHeight).toBe('');
  });

  it('the window follows a scroll position computed from the measured heights', () => {
    mockRowHeights(tall);
    renderUi(h(TestTable, { data: repeatRows(10_000) }));
    const scroller = screen.getByRole('region', { name: /Kết quả kiểm tra/ });
    Object.defineProperty(scroller, 'scrollTop', { configurable: true, value: 48 * 5000 });
    fireEvent.scroll(scroller);
    const indexes = bodyRows().map((r) => Number(r.getAttribute('data-index')));
    expect(bodyRows().length).toBeLessThan(200);
    expect(Math.min(...indexes)).toBeGreaterThan(1000);
  });
});

describe('DataTable: measured heights follow the row, not the position (L1)', () => {
  const withReason = repeatRows(40).map((r) => ({ ...r, reason: `row-${r.id}` }));
  const heightOfText = (el: Element) => (el.textContent?.match(/row-(\d+)/)?.[1] === '0' ? 160 : 48);
  const rendered = () => bodyRows().length;

  it('after the rows are reordered the window equals the one of a fresh render of that order', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const height = this.getAttribute('data-index') === null ? 0 : heightOfText(this);
      return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: height, width: 0, height, toJSON: () => ({}) };
    });
    const reordered = [...withReason.slice(1), withReason[0]!]; // the tall row leaves the window; ids are unchanged
    const view = renderUi(h(TestTable, { data: withReason, overscan: 0 }));
    const before = rendered();
    view.rerender(h(ToastProvider, null, h(TestTable, { data: reordered, overscan: 0 })));
    const after = rendered();
    view.unmount();
    renderUi(h(TestTable, { data: reordered, overscan: 0 }));
    const fresh = rendered();
    expect(before).toBeLessThan(fresh); // control: the tall first row really changes the window
    expect(after).toBe(fresh); // an index-keyed cache would keep the 160 px for whatever row is now first
  });
});
