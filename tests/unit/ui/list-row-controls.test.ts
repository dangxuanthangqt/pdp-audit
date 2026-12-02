// @vitest-environment jsdom
// A list of rows, from the keyboard: Up / Down / Delete with names that say which row of which list, the focus where the
// person is working, a spoken line for each move, a row that keeps its box while typing. Real ListEditor.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { FieldContext } from '@/components/features/rules-edit/fields/field-context';
import { WordListEditor } from '@/components/features/rules-edit/fields/word-list-editor';
import type { TextRow } from '@/components/features/rules-edit/profile/price-form-model';
import en from '@/messages/en/index.ts';
import vi_ from '@/messages/vi/index.ts';
import { renderUi } from './helpers';

const rows = (...texts: string[]): TextRow[] => texts.map((text, i) => ({ rid: `t${i + 1}`, text }));

function Harness({ start }: { start: TextRow[] }) {
  const [list, setList] = useState(start);
  const editor = h(WordListEditor, { template: 'name.patterns', label: 'Mẫu tên', itemLabel: 'Mẫu', rows: list, onChange: setList });
  return h(FieldContext, { issues: new Map(), required: new Set<string>(), children: editor });
}
const texts = () => screen.getAllByRole('textbox').map((b) => (b as HTMLInputElement).value);
const status = () => screen.getAllByRole('status').map((s) => s.textContent).join('|');

describe('list rows', () => {
  it('is a real list with a name; each row has its own buttons named by row and list', () => {
    renderUi(h(Harness, { start: rows('a', 'b', 'c') }));
    const list = screen.getByRole('list', { name: 'Mẫu tên' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Chuyển dòng 2 của Mẫu tên lên' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chuyển dòng 2 của Mẫu tên xuống' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xóa dòng 2 của Mẫu tên' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Thêm dòng vào Mẫu tên' }).textContent).toBe('Thêm dòng');
  });

  it('Up and Down reorder, the focus stays on the button just pressed, and a line says where the row went', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: rows('a', 'b', 'c') }));
    await user.click(screen.getByRole('button', { name: 'Chuyển dòng 1 của Mẫu tên xuống' }));
    expect(texts()).toEqual(['b', 'a', 'c']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chuyển dòng 2 của Mẫu tên xuống' }));
    expect(await screen.findByText('Dòng chuyển sang vị trí 2 trên 3.')).toBeTruthy();
    await user.click(document.activeElement as HTMLElement);
    expect(texts()).toEqual(['b', 'c', 'a']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chuyển dòng 3 của Mẫu tên xuống' }));
  });

  it('the first Up and the last Down are aria-disabled (not disabled: the focus can stay) and do nothing', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: rows('a', 'b') }));
    const up = screen.getByRole('button', { name: 'Chuyển dòng 1 của Mẫu tên lên' });
    expect(up.getAttribute('aria-disabled')).toBe('true');
    expect((up as HTMLButtonElement).disabled).toBe(false);
    await user.click(up);
    expect(texts()).toEqual(['a', 'b']);
    expect(screen.getByRole('button', { name: 'Chuyển dòng 2 của Mẫu tên xuống' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('Add row appends a row and puts the focus in its box; Delete removes the row and puts the focus on Add row', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: rows('a') }));
    await user.click(screen.getByRole('button', { name: 'Thêm dòng vào Mẫu tên' }));
    expect(texts()).toEqual(['a', '']);
    expect(document.activeElement).toBe(screen.getAllByRole('textbox')[1]);
    expect(await screen.findByText('Đã thêm dòng 2.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Xóa dòng 1 của Mẫu tên' }));
    expect(texts()).toEqual(['']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Thêm dòng vào Mẫu tên' }));
    expect(await screen.findByText('Đã xóa dòng 1.')).toBeTruthy();
  });

  it('an empty list says so and still offers Add row', () => {
    renderUi(h(Harness, { start: [] }));
    expect(screen.getByText('Chưa có dòng nào.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Thêm dòng vào Mẫu tên' })).toBeTruthy();
    expect(status()).toBe('');
  });

  it('typing in a row keeps the focus in its box (the row is keyed by its id, not by what is typed)', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: rows('a', 'b') }));
    const box = screen.getAllByRole('textbox')[0]!;
    await user.click(box);
    await user.type(box, 'bcd');
    expect(texts()).toEqual(['abcd', 'b']);
    expect(document.activeElement).toBe(screen.getAllByRole('textbox')[0]);
  });
});

describe('the name of a button holds the text it shows (WCAG 2.5.3, label in name)', () => {
  it.each([['vi', vi_], ['en', en]] as const)('%s: Add row to <list> contains the visible "Add row"', (_locale, messages) => {
    const { add, addLabel } = messages.rulesProfileEdit.list;
    expect(addLabel.replace('{list}', 'X').toLowerCase()).toContain(add.toLowerCase());
  });
});
