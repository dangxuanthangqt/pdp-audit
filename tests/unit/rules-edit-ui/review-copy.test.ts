// @vitest-environment jsdom
// The review blocks were written for a file ("Bỏ tệp này", "Kiểm lại tệp"). The profile form gives them its own words through
// an optional `copy`; without it they must say exactly what they said on the import screen (plan 261202-0025 phase 05, F3).
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { ConfirmChangeDialog, type ConfirmChangeDialogProps } from '@/components/features/rules-edit/review/confirm-change-dialog';
import { DiffSummary } from '@/components/features/rules-edit/review/diff-summary';
import { ImpactPanel } from '@/components/features/rules-edit/review/impact-panel';
import { ReasonField } from '@/components/features/rules-edit/review/reason-field';
import type { ReviewCopy } from '@/components/features/rules-edit/review/review-copy';
import { renderUi } from '../ui/helpers';

const diff = [{ unit: 'product-types/x', kind: 'product-type', change: 'changed' as const, leaves: [] }];
const noop = () => {};
const dialog = (over: Partial<ConfirmChangeDialogProps>) =>
  renderUi(h(ConfirmChangeDialog, { open: true, onOpenChange: noop, summary: { n: 1, added: 0, changed: 1, removed: 0 }, removing: 0, impactUnknown: false, reason: '', onReasonChange: noop, pending: false, conflict: false, error: null, onSubmit: noop, onRecheck: noop, ...over }));

describe('without copy: the words of the import screen', () => {
  it('DiffSummary', () => {
    renderUi(h(DiffSummary, { result: { diff, rulesVersion: 1 }, onDiscard: noop, discarding: false, discardFailed: true }));
    expect(screen.getByRole('button', { name: 'Bỏ tệp này' })).toBeTruthy();
    expect(screen.getByText('Chưa bỏ được tệp này. Kiểm tra app còn chạy rồi thử lại.')).toBeTruthy();
  });

  it('ImpactPanel: the button and the sentence of a failed job', () => {
    renderUi(h(ImpactPanel, { impact: { status: 'failed', code: 'IMPACT_JOB_FAILED' }, retrying: false, onRecheck: noop, rechecking: false }));
    expect(screen.getByRole('button', { name: 'Kiểm lại tệp' })).toBeTruthy();
    expect(screen.getByText(/Bấm Kiểm lại tệp để tính lại\./)).toBeTruthy();
  });

  it('ReasonField and ConfirmChangeDialog: conflict, refusal and the red line of a deletion', () => {
    renderUi(h(ReasonField, { value: '', onChange: noop, invalid: false, fieldRef: null }));
    expect(screen.getByText('Ghi vào Lịch sử cùng tên tệp. Tối đa 500 ký tự.')).toBeTruthy();
    dialog({ conflict: true });
    expect(screen.getByText(/Có người sửa quy tắc sau lúc bạn kiểm tệp/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kiểm lại tệp' })).toBeTruthy();
  });

  it('ConfirmChangeDialog: the title, the label of the reason and the apply buttons', () => {
    const { unmount } = dialog({});
    expect(screen.getByRole('dialog', { name: 'Áp dụng thay đổi này?' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Lý do thay đổi' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeTruthy();
    unmount();
    dialog({ removing: 3 });
    expect(screen.getByRole('button', { name: 'Áp dụng và xóa 3 hồ sơ' })).toBeTruthy();
  });

  it('ConfirmChangeDialog: refusal and deletion lines', () => {
    dialog({ removing: 2, error: { key: 'notOpen' } });
    expect(screen.getByText('Tệp là bộ đầy đủ: 2 hồ sơ sẽ bị xóa')).toBeTruthy();
    expect(screen.getByText('Thay đổi này đã được áp dụng hoặc đã hủy. Chọn lại tệp nếu cần.')).toBeTruthy();
  });
});

describe('with copy: the profile form\'s own words, nothing of the file left', () => {
  const copy: ReviewCopy = {
    discard: 'Quay lại sửa', discardFailed: 'Chưa quay lại được.', recheck: 'Xem thay đổi lại', slowBody: 'Lâu hơn thường lệ.', impactCodes: { IMPACT_JOB_FAILED: 'Tính ảnh hưởng bị lỗi.' },
    reasonHint: 'Ghi vào Lịch sử cùng thay đổi này.', removingTitle: 'Hồ sơ này sẽ bị xóa', conflictTitle: 'Quy tắc vừa đổi bởi bộ #7', conflictBody: 'Có người đã sửa quy tắc.', conflictAction: 'Mở lại bản mới',
    applyErrors: { notOpen: 'Đã áp dụng hoặc đã hủy.' },
  };

  it('ConfirmChangeDialog: the title, the apply buttons and the label of the reason (an undo\'s own)', () => {
    const undo: ReviewCopy = { title: 'Hoàn tác lần #12?', applyLabel: 'Hoàn tác', applyRemovingLabel: 'Hoàn tác và xóa 3 hồ sơ', reasonLabel: 'Lý do hoàn tác' };
    const { unmount } = dialog({ copy: undo });
    expect(screen.getByRole('dialog', { name: 'Hoàn tác lần #12?' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Lý do hoàn tác' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hoàn tác' })).toBeTruthy();
    unmount();
    dialog({ removing: 3, copy: undo });
    expect(screen.getByRole('button', { name: 'Hoàn tác và xóa 3 hồ sơ' })).toBeTruthy();
  });

  it('DiffSummary and ImpactPanel', () => {
    renderUi(h(DiffSummary, { result: { diff, rulesVersion: 1 }, onDiscard: noop, discarding: false, discardFailed: true, copy }));
    expect(screen.getByRole('button', { name: 'Quay lại sửa' })).toBeTruthy();
    expect(screen.getByText('Chưa quay lại được.')).toBeTruthy();
    expect(screen.queryByText(/tệp/)).toBeNull();
  });

  it('ImpactPanel: the button, the code sentence (other codes keep theirs)', () => {
    renderUi(h(ImpactPanel, { impact: { status: 'failed', code: 'IMPACT_JOB_FAILED' }, retrying: false, onRecheck: noop, rechecking: false, copy }));
    expect(screen.getByRole('button', { name: 'Xem thay đổi lại' })).toBeTruthy();
    expect(screen.getByText('Tính ảnh hưởng bị lỗi.')).toBeTruthy();
  });

  it('ImpactPanel: an other code keeps the import sentence', () => {
    renderUi(h(ImpactPanel, { impact: { status: 'failed', code: 'RULES_UNREADABLE' }, retrying: false, onRecheck: noop, rechecking: false, copy }));
    expect(screen.getByText(/App không đọc được bộ quy tắc đang lưu/)).toBeTruthy();
  });

  it('ConfirmChangeDialog: reason hint, deletion line, refusal, conflict', () => {
    const { unmount } = dialog({ removing: 1, error: { key: 'notOpen' }, copy });
    expect(screen.getByText('Ghi vào Lịch sử cùng thay đổi này.')).toBeTruthy();
    expect(screen.getByText('Hồ sơ này sẽ bị xóa')).toBeTruthy();
    expect(screen.getByText('Đã áp dụng hoặc đã hủy.')).toBeTruthy();
    unmount();
    dialog({ conflict: true, copy });
    expect(screen.getByText('Quy tắc vừa đổi bởi bộ #7')).toBeTruthy();
    expect(screen.getByText('Có người đã sửa quy tắc.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mở lại bản mới' })).toBeTruthy();
  });
});
