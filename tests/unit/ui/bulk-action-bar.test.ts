// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BulkActionBar } from '@/components/data-table/bulk-action-bar';
import { ToastProvider } from '@/components/ui/toast';
import { renderUi, seriousViolations } from './helpers';

const withToasts = (count: number) => h(ToastProvider, null, h(BulkActionBar, { selectedCount: count, actions: actions(async () => {}), onClear: () => {} }));
const actions = (run: () => Promise<void>) => [{ id: 'ok', label: 'Đánh dấu Ổn', onAction: run }];

describe('BulkActionBar', () => {
  it('shows no bar when no row is selected, but keeps an (empty) live region mounted', () => {
    renderUi(h(BulkActionBar, { selectedCount: 0, actions: actions(async () => {}), onClear: () => {} }));
    expect(screen.queryByRole('region', { name: 'Thao tác hàng loạt' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('keeps the same live region element while the count changes, so screen readers announce it', () => {
    const view = renderUi(h(BulkActionBar, { selectedCount: 0, actions: actions(async () => {}), onClear: () => {} }));
    const region = screen.getByRole('status');
    view.rerender(withToasts(3));
    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toBe('Đã chọn 3 dòng');
    view.rerender(withToasts(0));
    expect(screen.getByRole('status')).toBe(region);
  });

  it('clears the selection after a successful action, not after a failed one', async () => {
    const onClear = vi.fn();
    renderUi(h(BulkActionBar, { selectedCount: 2, actions: actions(async () => {}), onClear }));
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu Ổn' }));
    await waitFor(() => expect(onClear).toHaveBeenCalledOnce());
  });

  it('announces the selection count and exposes a labelled region', () => {
    renderUi(h(BulkActionBar, { selectedCount: 3, actions: actions(async () => {}), onClear: () => {} }));
    expect(screen.getByRole('region', { name: 'Thao tác hàng loạt' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Đã chọn 3 dòng');
  });

  it('runs the action, shows loading, then a success toast', async () => {
    let release!: () => void;
    const run = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    renderUi(h(BulkActionBar, { selectedCount: 2, actions: actions(run), onClear: () => {} }));
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu Ổn' }));
    expect(run).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Đánh dấu Ổn' }).getAttribute('aria-busy')).toBe('true');
    release();
    await waitFor(() => expect(screen.getByText('Hoàn tất: Đánh dấu Ổn')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Đánh dấu Ổn' }).getAttribute('aria-busy')).toBeNull();
  });

  it('shows an error toast with the reason and keeps the selection when the action fails', async () => {
    const onClear = vi.fn();
    renderUi(h(BulkActionBar, { selectedCount: 2, actions: actions(async () => { throw new Error('API 500'); }), onClear: onClear }));
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu Ổn' }));
    await waitFor(() => expect(screen.getByText('API 500')).toBeTruthy());
    expect(onClear).not.toHaveBeenCalled();
  });

  it('clears the selection from the keyboard', async () => {
    const onClear = vi.fn();
    renderUi(h(BulkActionBar, { selectedCount: 1, actions: actions(async () => {}), onClear: onClear }));
    screen.getByRole('button', { name: 'Bỏ chọn' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('has no serious or critical axe violations', async () => {
    const { container } = renderUi(h(BulkActionBar, { selectedCount: 4, actions: actions(async () => {}), onClear: () => {} }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
