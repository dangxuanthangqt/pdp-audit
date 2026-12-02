// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCheckRows, repeatRows } from './fixture-rows';
import { TestTable } from './harness';
import { renderUi, seriousViolations } from './helpers';

const VIEWPORT = 440;
const bodyRows = () => Array.from(document.querySelectorAll('tbody tr[data-row]'));

// jsdom has no layout: give the scroll container a measurable viewport so the virtualizer renders a window.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
});
afterEach(() => vi.restoreAllMocks());

describe('DataTable', () => {
  it('renders fixture rows with a table caption, column headers and aria-rowcount', () => {
    const data = repeatRows(20);
    renderUi(h(TestTable, { data }));
    expect(screen.getByRole('table', { name: 'Kết quả kiểm tra' }).getAttribute('aria-rowcount')).toBe('21');
    for (const h of ['SKU', 'Check', 'Kết quả', 'Lý do']) expect(screen.getByRole('columnheader', { name: new RegExp(h) })).toBeTruthy();
    expect(within(bodyRows()[0] as HTMLElement).getByText(data[0]!.sku)).toBeTruthy();
  });

  it('10,000 rows: renders a window of fewer than 200 DOM rows, and moves the window on scroll', () => {
    renderUi(h(TestTable, { data: repeatRows(10_000) }));
    const first = bodyRows().length;
    expect(first).toBeGreaterThan(5);
    expect(first).toBeLessThan(200);
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toBe('10001');

    const scroller = screen.getByRole('region', { name: /Kết quả kiểm tra/ });
    Object.defineProperty(scroller, 'scrollTop', { configurable: true, value: 48 * 5000 });
    fireEvent.scroll(scroller);
    const indexes = bodyRows().map((r) => Number(r.getAttribute('aria-rowindex')));
    expect(bodyRows().length).toBeLessThan(200);
    expect(indexes).toContain(5001);
    expect(indexes).not.toContain(2);
  });

  it('sorts by a header button and reflects it in aria-sort', async () => {
    const data = loadCheckRows().slice(0, 15).map((r, i) => ({ ...r, id: String(i) }));
    renderUi(h(TestTable, { data }));
    const header = screen.getByRole('columnheader', { name: /Check/ });
    expect(header.getAttribute('aria-sort')).toBe('none');
    await userEvent.click(within(header).getByRole('button'));
    expect(header.getAttribute('aria-sort')).toBe('ascending');
    const asc = bodyRows().map((r) => r.querySelectorAll('td')[1]!.textContent);
    expect(asc).toEqual([...asc].sort());
    await userEvent.click(within(header).getByRole('button'));
    expect(header.getAttribute('aria-sort')).toBe('descending');
    expect(bodyRows().map((r) => r.querySelectorAll('td')[1]!.textContent)).toEqual([...asc].reverse());
  });

  it('does not offer sorting on columns that disable it', () => {
    renderUi(h(TestTable, { data: repeatRows(5) }));
    expect(within(screen.getByRole('columnheader', { name: /Kết quả/ })).queryByRole('button')).toBeNull();
  });

  it('selects rows with checkboxes (keyboard + pointer) and reports the selection', async () => {
    const onChange = vi.fn();
    renderUi(
      h(TestTable, {
        data: repeatRows(10),
        enableSelection: true,
        getRowLabel: (r) => `${r.sku} ${r.check_item}`,
        onRowSelectionChange: onChange,
      }),
    );
    const first = repeatRows(1)[0]!;
    const box = screen.getByRole('checkbox', { name: `Chọn ${first.sku} ${first.check_item}` });
    box.focus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith({ '0': true });
    expect(box).toHaveProperty('checked', true);
    expect(bodyRows()[0]!.getAttribute('aria-selected')).toBe('true');
  });

  it('select-all covers every row, not only the rendered window', async () => {
    const onChange = vi.fn();
    renderUi(h(TestTable, { data: repeatRows(10_000), enableSelection: true, onRowSelectionChange: onChange }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng' }));
    expect(Object.keys(onChange.mock.lastCall![0] as object)).toHaveLength(10_000);
  });

  it('shows the empty state instead of an empty grid, and offers no sorting while there are no rows', () => {
    renderUi(h(TestTable, { data: [], emptyState: h('p', null, 'Không có dòng nào') }));
    expect(screen.getByText('Không có dòng nào')).toBeTruthy();
    // The header row stays (the user still sees which table), but there is nothing to sort.
    expect(screen.getByRole('columnheader', { name: 'Check' }).getAttribute('aria-sort')).toBeNull();
    expect(within(screen.getByRole('table')).queryAllByRole('button')).toEqual([]);
  });

  it('right-aligns the headers of alignEndColumns and pins columns only from md', () => {
    renderUi(h(TestTable, { alignEndColumns: ['sku'], stickyFirstColumn: true, enableSelection: true }));
    const sku = screen.getByRole('columnheader', { name: /SKU/ });
    expect(sku.className).toContain('text-right');
    expect(screen.getByRole('columnheader', { name: /Check/ }).className).not.toContain('text-right');
    // Pinned = the checkbox column and the first data column, `md:` only (a phone has no room for a pinned name column).
    expect(sku.className).toMatch(/(^| )md:sticky( |$)/);
    expect(sku.className).toMatch(/(^| )md:left-11( |$)/);
    // Pinned header must stay above the other header cells (z-2) and the pinned body cells (md:z-1) from md up.
    expect(sku.className).toMatch(/(^| )md:z-\[3\]( |$)/);
    expect(sku.className).not.toMatch(/(^| )z-\[3\]( |$)/);
    expect(sku.className).not.toMatch(/(^| )left-/);
    expect(within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[1]!.className).toMatch(/(^| )md:sticky( |$)/);
  });

  it('full-width rows keep their checkbox and their content in view when the table scrolls sideways (md up)', () => {
    const data = repeatRows(5);
    renderUi(h(TestTable, { data, stickyFirstColumn: true, enableSelection: true, renderFullRow: (r: { id: string }) => (r.id === data[0]!.id ? h('div', null, 'Sản phẩm A') : undefined) }));
    const [checkboxCell, fullCell] = within(bodyRows()[0] as HTMLElement).getAllByRole('cell');
    expect(checkboxCell!.className).toMatch(/(^| )md:sticky( |$)/);
    // The content is pinned next to the checkbox and as wide as the visible frame, so nothing slides out of view.
    const content = within(fullCell!).getByText('Sản phẩm A').parentElement!;
    expect(content.className).toMatch(/(^| )md:sticky( |$)/);
    expect(content.className).toMatch(/md:w-\[calc\(100cqw/);
    expect(screen.getByRole('region', { name: /Kết quả kiểm tra/ }).className).toMatch(/(^| )@container( |$)/);
  });

  it('keeps the scroll region keyboard-reachable and has no serious axe violations', async () => {
    const { container } = renderUi(h(TestTable, { data: repeatRows(40), enableSelection: true }));
    expect(screen.getByRole('region', { name: /Kết quả kiểm tra/ }).getAttribute('tabindex')).toBe('0');
    expect(await seriousViolations(container)).toEqual([]);
  });
});
