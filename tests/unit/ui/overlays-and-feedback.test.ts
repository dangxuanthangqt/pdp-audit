// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReviewStatusSelect } from '@/components/status/review-status-select';
import { Drawer } from '@/components/ui/drawer';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { renderUi, seriousViolations } from './helpers';

function DrawerHarness() {
  const [open, setOpen] = useState(false);
  return h(
    'div',
    null,
    h('button', { onClick: () => setOpen(true) }, 'Xem chi tiết'),
    h(Drawer, { open, onOpenChange: setOpen, title: 'Chi tiết check', description: 'Giá niêm yết', children: h('p', null, 'Nội dung') }),
  );
}

function ToastHarness() {
  const { toast } = useToast();
  return h('button', { onClick: () => toast({ title: 'Đã lưu', variant: 'success' }) }, 'Lưu');
}

afterEach(() => vi.useRealTimers());

describe('Drawer', () => {
  it('opens as a labelled dialog, traps Esc to close, and returns focus to the opener', async () => {
    renderUi(h(DrawerHarness));
    const opener = screen.getByRole('button', { name: 'Xem chi tiết' });
    await userEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'Chi tiết check' })).toBeTruthy();
    expect(await seriousViolations(document.body)).toEqual([]);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});

describe('Toast', () => {
  it('announces politely without taking focus, and auto-dismisses after 5 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderUi(h(ToastHarness));
    const trigger = screen.getByRole('button', { name: 'Lưu' });
    trigger.focus();
    await userEvent.click(trigger);
    const region = screen.getByRole('region', { name: 'Thông báo' });
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('Đã lưu')).toBeTruthy();
    expect(document.activeElement).toBe(trigger);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5001);
    });
    expect(screen.queryByText('Đã lưu')).toBeNull();
  });

  it('can be dismissed by keyboard', async () => {
    renderUi(h(ToastHarness));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    screen.getByRole('button', { name: 'Đóng thông báo' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByText('Đã lưu')).toBeNull();
  });

  it('throws a clear error when used outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(h(ToastHarness))).toThrow('useToast must be used inside <ToastProvider>');
    spy.mockRestore();
  });
});

describe('ReviewStatusSelect', () => {
  const select = () => screen.getByRole('combobox', { name: 'Review cho giá' }) as HTMLSelectElement;

  it('shows loading while saving, then a success toast', async () => {
    let finish!: () => void;
    const onChange = vi.fn((): Promise<void> => new Promise<void>((resolve) => (finish = resolve)));
    renderUi(h(ReviewStatusSelect, { value: null, onChange, label: 'Review cho giá' }));
    await userEvent.selectOptions(select(), 'NEEDS_FIX');
    expect(onChange).toHaveBeenCalledWith('NEEDS_FIX');
    expect(select().disabled).toBe(true);
    expect(select().value).toBe('NEEDS_FIX');
    finish();
    await waitFor(() => expect(screen.getByText('Đã lưu review')).toBeTruthy());
    expect(select().disabled).toBe(false);
  });

  it('reverts and shows the reason when saving fails', async () => {
    const onChange = vi.fn(async () => {
      throw new Error('API 500');
    });
    renderUi(h(ReviewStatusSelect, { value: 'OK', onChange, label: 'Review cho giá' }));
    await userEvent.selectOptions(select(), 'FIXED');
    await waitFor(() => expect(screen.getByText('API 500')).toBeTruthy());
    expect(select().value).toBe('OK');
  });

  it('can clear a review and has no serious axe violations', async () => {
    const onChange = vi.fn(async () => {});
    const { container } = renderUi(h(ReviewStatusSelect, { value: 'OK', onChange, label: 'Review cho giá' }));
    await userEvent.selectOptions(select(), '');
    expect(onChange).toHaveBeenCalledWith(null);
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('EmptyState', () => {
  it('says what is empty and offers a next step', async () => {
    const { container } = renderUi(h(EmptyState, { title: 'Chưa có collection nào', description: 'Chạy Scan để tạo dữ liệu.', action: h('button', null, 'Mở Nguồn dữ liệu') }));
    expect(screen.getByRole('heading', { name: 'Chưa có collection nào' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mở Nguồn dữ liệu' })).toBeTruthy();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('axe harness', () => {
  it('actually detects a serious violation (control for the other axe assertions)', async () => {
    const { container } = renderUi(h('button', null));
    expect((await seriousViolations(container)).join()).toContain('button-name');
  });
});
