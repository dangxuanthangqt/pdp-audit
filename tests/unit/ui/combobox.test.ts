// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox } from '@/components/ui/combobox';
import { renderUi, seriousViolations } from './helpers';

const OPTIONS = [
  { value: '', label: 'Tất cả mùa' },
  { value: 'christmas', label: 'Giáng sinh' },
  { value: 'tet', label: 'Tết Nguyên Đán' },
  { value: 'valentine', label: 'Valentine' },
];

function Harness({ initial = '', onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return h(
    'div',
    null,
    h('label', { htmlFor: 'season' }, 'Mùa'),
    h(Combobox, {
      id: 'season',
      value,
      options: OPTIONS,
      placeholder: 'Chọn mùa…',
      searchPlaceholder: 'Tìm mùa',
      emptyText: 'Không tìm thấy mùa nào',
      onChange: (v: string) => {
        setValue(v);
        onChange?.(v);
      },
    }),
  );
}

const button = () => screen.getByRole('combobox', { name: 'Mùa' });

describe('Combobox', () => {
  it('is named by its <label htmlFor> and shows the placeholder while value matches no option', () => {
    renderUi(h(Combobox, { id: 'x', value: 'nope', options: OPTIONS, placeholder: 'Chọn mùa…', searchPlaceholder: 'Tìm mùa', emptyText: '-', onChange: () => {} }));
    expect(screen.getByRole('combobox').textContent).toBe('Chọn mùa…');
    expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the label of the chosen option, including the "" option', () => {
    renderUi(h(Harness));
    expect(button().textContent).toBe('Tất cả mùa');
  });

  it.each([['{Enter}'], [' ']])('opens with %s; announces a dialog popup and points aria-controls at it only while open', async (key) => {
    renderUi(h(Harness));
    expect(button().getAttribute('aria-haspopup')).toBe('dialog');
    expect(button().hasAttribute('aria-controls')).toBe(false);
    button().focus();
    await userEvent.keyboard(key);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(button().getAttribute('aria-controls')!)?.getAttribute('role')).toBe('dialog');
  });

  it('opens with ArrowDown and focuses the search box', async () => {
    renderUi(h(Harness));
    button().focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(button().getAttribute('aria-controls')!)).not.toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByPlaceholderText('Tìm mùa')));
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
  });

  it('filters while typing, ignoring case and accents', async () => {
    renderUi(h(Harness));
    await userEvent.click(button());
    await userEvent.type(screen.getByPlaceholderText('Tìm mùa'), 'GIANG');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Giáng sinh']);
    await userEvent.clear(screen.getByPlaceholderText('Tìm mùa'));
    await userEvent.type(screen.getByPlaceholderText('Tìm mùa'), 'nguyen dan');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Tết Nguyên Đán']);
  });

  it('picks with Enter: calls onChange(value), closes, returns focus and shows the label', async () => {
    const onChange = vi.fn();
    renderUi(h(Harness, { onChange }));
    await userEvent.click(button());
    await userEvent.type(screen.getByPlaceholderText('Tìm mùa'), 'giang');
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('christmas');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(button().textContent).toBe('Giáng sinh');
    expect(document.activeElement).toBe(button());
  });

  it('picks with a click, and the "" option reports an empty string', async () => {
    const onChange = vi.fn();
    renderUi(h(Harness, { initial: 'tet', onChange }));
    await userEvent.click(button());
    await userEvent.click(screen.getByRole('option', { name: 'Tất cả mùa' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('');
    expect(button().textContent).toBe('Tất cả mùa');
  });

  it('shows one empty line that does not repeat the query', async () => {
    renderUi(h(Harness));
    await userEvent.click(button());
    await userEvent.type(screen.getByPlaceholderText('Tìm mùa'), 'zzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    const empty = screen.getByText('Không tìm thấy mùa nào');
    expect(empty.textContent).not.toContain('zzz');
  });

  it('closes on Escape and returns focus to the button without choosing', async () => {
    const onChange = vi.fn();
    renderUi(h(Harness, { onChange }));
    await userEvent.click(button());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(document.activeElement).toBe(button());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('lights the chosen option first when reopened, with a check mark', async () => {
    renderUi(h(Harness, { initial: 'tet' }));
    await userEvent.click(button());
    const chosen = screen.getByRole('option', { name: 'Tết Nguyên Đán' });
    expect(chosen.getAttribute('aria-selected')).toBe('true');
    expect(chosen.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('option', { name: 'Valentine' }).querySelector('svg')).toBeNull();
  });

  it('starts every opening with an empty search', async () => {
    renderUi(h(Harness));
    await userEvent.click(button());
    await userEvent.type(screen.getByPlaceholderText('Tìm mùa'), 'tet');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(button());
    expect((screen.getByPlaceholderText('Tìm mùa') as HTMLInputElement).value).toBe('');
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
  });

  it('does not open when disabled', async () => {
    renderUi(h(Combobox, { value: '', options: OPTIONS, searchPlaceholder: 'Tìm mùa', emptyText: '-', disabled: true, 'aria-label': 'Mùa', onChange: () => {} }));
    await userEvent.click(button());
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('has no serious axe violations closed or open', async () => {
    const { container } = renderUi(h(Harness));
    expect(await seriousViolations(container)).toEqual([]);
    await userEvent.click(button());
    expect(await seriousViolations(document.body)).toEqual([]);
  });
});
