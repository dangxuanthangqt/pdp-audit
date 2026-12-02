// @vitest-environment jsdom
// The confirmation of an import: a reason is required (said in the dialog, not by a locked button), a full file that
// deletes product types says so on the button, a conflict changes the dialog without losing the reason, and while it
// sends nothing can close it.
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmChangeDialog, type ConfirmChangeDialogProps } from '@/components/features/rules-edit/review/confirm-change-dialog';
import { renderUi } from './helpers';

const base: ConfirmChangeDialogProps = {
  open: true, onOpenChange: () => {}, summary: { n: 3, added: 1, changed: 2, removed: 0 }, removing: 0, impactUnknown: false,
  reason: '', onReasonChange: () => {}, pending: false, conflict: false, error: null, onSubmit: () => {}, onRecheck: () => {},
};
const show = (props: Partial<ConfirmChangeDialogProps> = {}) => renderUi(h(ConfirmChangeDialog, { ...base, ...props }));

/** A parent that owns the reason, like the import flow does. */
function WithReason(props: Partial<ConfirmChangeDialogProps>) {
  const [reason, setReason] = useState(props.reason ?? '');
  return h(ConfirmChangeDialog, { ...base, ...props, reason, onReasonChange: setReason });
}

describe('ConfirmChangeDialog', () => {
  it('opens with the focus in the reason field and says what will be written', () => {
    show();
    expect(screen.getByRole('dialog', { name: 'Áp dụng thay đổi này?' })).toBeTruthy();
    expect(screen.getByText('3 đơn vị đổi: 1 thêm, 2 sửa, 0 xóa.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Lý do thay đổi' }));
  });

  it('an empty reason is not sent: the field says so, is marked invalid and takes the focus back (the button is not locked)', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderUi(h(WithReason, { onSubmit }));
    const field = screen.getByRole('textbox', { name: 'Lý do thay đổi' });
    await user.type(field, '   ');
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Cần ghi lý do để áp dụng.')).toBeTruthy();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field);
  });

  it('a reason is sent trimmed, and typing clears the complaint', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderUi(h(WithReason, { onSubmit }));
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(screen.getByText('Cần ghi lý do để áp dụng.')).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: 'Lý do thay đổi' }), '  Giá mới cho thẻ  ');
    expect(screen.queryByText('Cần ghi lý do để áp dụng.')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(onSubmit).toHaveBeenCalledWith('Giá mới cho thẻ');
  });

  it('shows how much of the 500 characters is used', async () => {
    renderUi(h(WithReason, {}));
    expect(screen.getByText('0/500')).toBeTruthy();
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Lý do thay đổi' }), 'abc');
    expect(screen.getByText('3/500')).toBeTruthy();
  });

  it('a file that deletes product types names the count on the destructive button and warns above the field', () => {
    show({ removing: 2 });
    expect(screen.getByRole('button', { name: 'Áp dụng và xóa 2 hồ sơ' })).toBeTruthy();
    expect(screen.getByText('Tệp là bộ đầy đủ: 2 hồ sơ sẽ bị xóa')).toBeTruthy();
  });

  it('says when the effect on products is unknown', () => {
    show({ impactUnknown: true });
    expect(screen.getByText('Chưa tính được ảnh hưởng tới sản phẩm.')).toBeTruthy();
  });

  it('a refusal is told inside the dialog (an alert), and the dialog stays for a retry', () => {
    show({ error: { key: 'backup' } });
    expect(screen.getByRole('alert').textContent).toContain('Không sao lưu được dữ liệu nên chưa đổi gì.');
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toHaveProperty('disabled', false);
  });

  it('a conflict replaces the form with the explanation and the way out; the reason stays with the parent', async () => {
    const onRecheck = vi.fn();
    const onOpenChange = vi.fn();
    show({ conflict: true, reason: 'Giá mới', onRecheck, onOpenChange });
    expect(screen.getByText('Quy tắc vừa đổi')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Áp dụng' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Kiểm lại tệp' }));
    expect(onRecheck).toHaveBeenCalledOnce();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Đóng' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('while it sends, the button is busy and neither Esc nor Hủy closes it', async () => {
    const onOpenChange = vi.fn();
    show({ pending: true, onOpenChange, reason: 'x' });
    expect(screen.getByRole('button', { name: 'Áp dụng' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Hủy' })).toHaveProperty('disabled', true);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('Hủy closes it when nothing is sending', async () => {
    const onOpenChange = vi.fn();
    show({ onOpenChange });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
