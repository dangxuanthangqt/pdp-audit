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
  return h(
    'div',
    null,
    h('button', { onClick: () => toast({ title: 'Đã lưu', variant: 'success' }) }, 'Lưu'),
    h('button', { onClick: () => toast({ title: 'Không lưu được', description: 'API 500', variant: 'error' }) }, 'Gây lỗi'),
  );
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

  it('keeps an error toast until the user dismisses it (WCAG 2.2.1), success still auto-dismisses', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderUi(h(ToastHarness));
    await userEvent.click(screen.getByRole('button', { name: 'Gây lỗi' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5001);
    });
    expect(screen.queryByText('Đã lưu')).toBeNull();
    expect(screen.getByText('Không lưu được')).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60_000);
    });
    expect(screen.getByText('API 500')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(screen.queryByText('Không lưu được')).toBeNull();
  });

  it('sits above the Drawer and stays reachable while a modal is open', async () => {
    function Both() {
      const [open, setOpen] = useState(true);
      const { toast } = useToast();
      return h(
        'div',
        null,
        h('button', { onClick: () => toast({ title: 'Không lưu được', variant: 'error' }) }, 'Gây lỗi'),
        h(Drawer, { open, onOpenChange: setOpen, title: 'Chi tiết check', children: h('p', null, 'Nội dung') }),
      );
    }
    renderUi(h(Both));
    const dialog = screen.getByRole('dialog', { name: 'Chi tiết check' });
    const zOf = (el: Element) => Number(/(?:^|\s)z-(?:\[(\d+)\]|(\d+))(?:\s|$)/.exec(el.className)?.slice(1).find(Boolean));
    const region = document.querySelector('[aria-label="Thông báo"]')!;
    expect(zOf(region)).toBe(60);
    expect(zOf(region)).toBeGreaterThan(zOf(dialog));
    // the live region must not be aria-hidden by the modal, or the error would never be announced
    expect(screen.getByRole('region', { name: 'Thông báo' })).toBeTruthy();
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

// Radix sets `pointer-events: none` on <body> while a modal is open and the toast region re-enables it with a CSS class that jsdom
// does not load, so user-event's own pointer-events check is switched off for clicks on the toast.
const clickToastClose = () => userEvent.setup({ pointerEventsCheck: 0 }).click(screen.getByRole('button', { name: 'Đóng thông báo' }));

describe('Toast over a modal (M1)', () => {
  function DrawerWithToast() {
    const [open, setOpen] = useState(true);
    const { toast } = useToast();
    return h(
      Drawer,
      { open, onOpenChange: setOpen, title: 'Chi tiết check', children: h('button', { onClick: () => toast({ title: 'Không lưu được', variant: 'error' }) }, 'Gây lỗi') },
    );
  }

  it('dismissing a toast raised from inside an open Drawer leaves the Drawer open', async () => {
    renderUi(h(DrawerWithToast));
    await userEvent.click(screen.getByRole('button', { name: 'Gây lỗi' }));
    expect(screen.getByText('Không lưu được')).toBeTruthy();
    await clickToastClose();
    expect(screen.queryByText('Không lưu được')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Chi tiết check' })).toBeTruthy();
  });

  it('still closes the Drawer when the click is outside both the Drawer and the toasts', async () => {
    renderUi(h(DrawerWithToast));
    await userEvent.setup({ pointerEventsCheck: 0 }).click(document.querySelector('[data-state="open"].fixed.inset-0')!);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Toast cap (L4)', () => {
  function Many({ variants }: { variants: Array<'error' | 'info' | 'success'> }) {
    const { toast } = useToast();
    return h('button', { onClick: () => variants.forEach((variant, i) => toast({ title: `T${i}`, variant })) }, 'Bắn');
  }
  const shown = () => Array.from(document.querySelectorAll('[aria-label="Thông báo"] p.font-medium')).map((p) => p.textContent);

  it('drops the oldest non-error toast first, so an unread error survives the cap', async () => {
    renderUi(h(Many, { variants: ['error', 'info', 'info', 'info', 'info', 'info', 'success'] }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắn' }));
    expect(shown()).toEqual(['T0', 'T3', 'T4', 'T5', 'T6']);
  });

  it('drops the oldest error only when every toast is an error', async () => {
    renderUi(h(Many, { variants: ['error', 'error', 'error', 'error', 'error', 'error'] }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắn' }));
    expect(shown()).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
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
    // A quiet line, not a heading: it lives inside a section or a table whose own title is the h2 (V6 row 10).
    expect(screen.getByText('Chưa có collection nào').tagName).toBe('P');
    expect(screen.queryByRole('heading')).toBeNull();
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
