// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { renderUi } from './helpers';

describe('ConfirmDialog', () => {
  it('puts the initial focus on Hủy, so Enter right after opening never confirms', () => {
    const onConfirm = vi.fn(async () => {});
    renderUi(
      h(ConfirmDialog, {
        open: true,
        onOpenChange: () => {},
        title: 'Đánh dấu Done 14 sản phẩm?',
        description: 'Các sản phẩm PASS sẽ được ẩn khỏi danh sách.',
        confirmLabel: 'Đánh dấu Done',
        onConfirm,
      }),
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hủy' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
