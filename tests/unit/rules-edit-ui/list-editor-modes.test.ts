// @vitest-environment jsdom
// The three ways a long list is shown (plan 261202-0025 phase 06): compact rows (one line, a word list), a search box that hides
// rows without removing them (a row with an issue always shows), folded rows (a `<details>` that opens by itself on an issue).
// The default is the box-per-row list of phase 05 (tests/unit/ui/list-row-controls.test.ts keeps pinning it).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { FieldContext } from '@/components/features/rules-edit/fields/field-context';
import { ListEditor } from '@/components/features/rules-edit/fields/keyed-list-table';
import { WordListEditor } from '@/components/features/rules-edit/fields/word-list-editor';
import type { DecisionForm } from '@/components/features/rules-edit/profile/form-primitives';
import type { TextRow } from '@/components/features/rules-edit/profile/price-form-model';
import type { IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { renderUi } from '../ui/helpers';

const words = (n: number): TextRow[] => Array.from({ length: n }, (_, i) => ({ rid: `i${i}`, text: `word${i}` }));
const issue = (): IssueView => ({
  code: 'DUPLICATE_LIST_VALUE', severity: 'warning', unit: 'shared/spelling', path: 'brand_words[3]', sentence: { key: 'ruleIssues.zod.required', params: {} },
  location: { display: 'shared/spelling › brand_words[3]', filePointer: null, technical: 'shared/spelling › brand_words[3]: listed twice' },
});

function Words({ start, issues = new Map<string, IssueView[]>(), compact = true }: { start: TextRow[]; issues?: Map<string, IssueView[]>; compact?: boolean }) {
  const [rows, setRows] = useState(start);
  const editor = h(WordListEditor, { template: 'brand_words', label: 'Từ trong tên', itemLabel: 'Từ', rows, onChange: setRows, compact });
  return h(FieldContext, { issues, required: new Set<string>(), children: editor });
}
const item = (n: number) => screen.getByRole('textbox', { name: `Từ ${n}`, hidden: true }).closest('li')!;

describe('compact rows', () => {
  it('one line per word: a box named by its position and Delete; no Up / Down, no row title; Add comes before the list', () => {
    renderUi(h(Words, { start: words(3) }));
    const list = screen.getByRole('list', { name: 'Từ trong tên' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(item(2)).getByRole('button', { name: 'Xóa dòng 2 của Từ trong tên' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /lên$/ })).toBeNull();
    expect(screen.queryByText('Dòng 1')).toBeNull();
    const add = screen.getByRole('button', { name: 'Thêm dòng vào Từ trong tên' });
    expect(add.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('typing, adding (the focus goes into the new box) and deleting work from the keyboard', async () => {
    const user = userEvent.setup();
    renderUi(h(Words, { start: words(2) }));
    await user.type(screen.getByRole('textbox', { name: 'Từ 1' }), 'X');
    expect((screen.getByRole('textbox', { name: 'Từ 1' }) as HTMLInputElement).value).toBe('word0X');
    await user.click(screen.getByRole('button', { name: 'Thêm dòng vào Từ trong tên' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Từ 3' }));
    await user.click(screen.getByRole('button', { name: 'Xóa dòng 1 của Từ trong tên' }));
    expect(screen.getAllByRole('textbox').map((b) => (b as HTMLInputElement).value)).toEqual(['word1', '']);
  });

  it('a word that came with a decision shows no decision box (it is kept in the data, plan 261202-2229 phase 05); neither does a plain word', () => {
    const decision: DecisionForm = { by: 'Vi', on: '2026-11-13', source: 'recipient_aliases.yaml', note: '' };
    renderUi(h(Words, { start: [{ rid: 'i0', text: 'Spanish', decision }, { rid: 'i1', text: 'plain' }] }));
    expect(within(item(1)).queryByText(/Vi · 2026-11-13/)).toBeNull();
    expect(within(item(1)).queryByText('Quyết định')).toBeNull();
    expect(within(item(2)).queryByText('Quyết định')).toBeNull();
  });
});

describe('search', () => {
  it('a search box only above 20 rows; rows that do not match are hidden, not removed; clearing shows them again', async () => {
    const user = userEvent.setup();
    const small = renderUi(h(Words, { start: words(20) }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    small.unmount();
    renderUi(h(Words, { start: words(25) }));
    const box = screen.getByRole('searchbox', { name: 'Tìm trong danh sách Từ trong tên' });
    expect(box.closest('[role="search"]')).toBeTruthy();
    await user.type(box, 'word2');
    const shown = screen.getAllByRole('listitem').filter((li) => !li.hasAttribute('hidden'));
    expect(shown.map((li) => (within(li).getByRole('textbox') as HTMLInputElement).value)).toEqual(['word2', 'word20', 'word21', 'word22', 'word23', 'word24']);
    expect(screen.getAllByRole('textbox', { hidden: true })).toHaveLength(25);
    await user.clear(box);
    expect(screen.getAllByRole('listitem').filter((li) => li.hasAttribute('hidden'))).toHaveLength(0);
  });

  it('a row with an issue stays visible however it was searched; a search with no match says so', async () => {
    const user = userEvent.setup();
    const issues = new Map([['brand_words[]#i3', [issue()]]]);
    renderUi(h(Words, { start: words(25), issues }));
    await user.type(screen.getByRole('searchbox'), 'word24');
    expect(item(4).hasAttribute('hidden')).toBe(false);
    expect(item(10).hasAttribute('hidden')).toBe(true);
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'nothing like it');
    expect(screen.getByText('Không có dòng nào khớp.')).toBeTruthy();
  });
});

describe('folded rows', () => {
  interface Person extends TextRow { more: string }
  function Folded({ issues = new Map<string, IssueView[]>() }: { issues?: Map<string, IssueView[]> }) {
    const [rows, setRows] = useState<Person[]>([{ rid: 'i0', text: 'Mom', more: 'a' }, { rid: 'i1', text: 'Dad', more: 'b' }]);
    const editor = h(ListEditor<Person>, {
      template: 'recipients', label: 'Người nhận', rows, onChange: setRows, makeRow: () => ({ rid: 'n1', text: '', more: '' }), summary: (row) => `Tóm tắt ${row.text}`,
      children: (row: Person) => h('p', null, `Trong ${row.text}`),
    });
    return h(FieldContext, { issues, required: new Set<string>(), children: editor });
  }

  it('each row is a details with its summary, closed; Up / Down / Delete stay outside the summary', async () => {
    const user = userEvent.setup();
    renderUi(h(Folded));
    const first = screen.getByText('Tóm tắt Mom').closest('details')!;
    expect(first.open).toBe(false);
    expect(within(first).queryByRole('button')).toBeNull();
    expect(screen.getByRole('button', { name: 'Chuyển dòng 1 của Người nhận xuống' })).toBeTruthy();
    await user.click(screen.getByText('Tóm tắt Mom'));
    expect(first.open).toBe(true);
  });

  it('a row with an issue opens by itself; a row the person adds is open', async () => {
    const user = userEvent.setup();
    const error: IssueView = { ...issue(), severity: 'error', path: 'recipients[1]' };
    renderUi(h(Folded, { issues: new Map([['recipients[]#i1', [error]]]) }));
    expect((screen.getByText('Tóm tắt Dad').closest('details') as HTMLDetailsElement).open).toBe(true);
    expect((screen.getByText('Tóm tắt Mom').closest('details') as HTMLDetailsElement).open).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Thêm dòng vào Người nhận' }));
    expect((screen.getByText('Tóm tắt').closest('details') as HTMLDetailsElement).open).toBe(true);
  });
});
