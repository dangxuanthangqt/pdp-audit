// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyTextButton } from '@/components/shell/copy-text-button';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { renderUi } from './helpers';

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

afterEach(() => vi.useRealTimers());

describe('CopyTextButton', () => {
  it('copies the text, says so, then goes back to "Sao chép"', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    renderUi(h(CopyTextButton, { text: 'rules: price: bad key' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sao chép' })));
    expect(writeText).toHaveBeenCalledWith('rules: price: bad key');
    expect(screen.getByRole('button', { name: 'Đã sao chép' })).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole('button', { name: 'Sao chép' })).toBeTruthy();
  });

  it('tells the user to copy by hand when the browser refuses the clipboard', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    renderUi(h(CopyTextButton, { text: 'x' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sao chép' })));
    expect(screen.getByRole('status').textContent).toMatch(/copy tay/);
  });
});

describe('RuleErrorsPanel', () => {
  it('copies every line and tells the user what to do with them', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    renderUi(h(RuleErrorsPanel, { lines: ['shared/a: one', 'shared/b: two'] }));
    expect(screen.getByText(/gửi cho lập trình viên/)).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Sao chép' })));
    expect(writeText).toHaveBeenCalledWith('shared/a: one\nshared/b: two');
  });
});
