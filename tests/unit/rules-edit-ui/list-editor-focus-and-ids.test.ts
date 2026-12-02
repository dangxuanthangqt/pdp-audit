// @vitest-environment jsdom
// Review of phase 06 (W1–W3, S1, S3–S5): where the focus goes after a row moved / was deleted / added in a list that holds other lists,
// a row added while a search hides it, an error that must appear once under a one-box row, and the names of searches and rows.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldContext, RowScope } from '@/components/features/rules-edit/fields/field-context';
import { WordListEditor } from '@/components/features/rules-edit/fields/word-list-editor';
import { ReadOnlyField } from '@/components/features/rules-edit/shared-units/read-only-field';
import type { TextRow } from '@/components/features/rules-edit/profile/price-form-model';
import type { IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { renderUi } from '../ui/helpers';
import { serve, showUnit } from './shared-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => vi.unstubAllGlobals());

const words = (n: number): TextRow[] => Array.from({ length: n }, (_, i) => ({ rid: `i${i}`, text: `word${i}` }));
const issue: IssueView = {
  code: 'NAME_PATTERN_INVALID', severity: 'error', unit: 'x', path: 'name.patterns[=a]', sentence: { key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } },
  location: { display: 'x › name.patterns[=a]', filePointer: null, technical: 'x › name.patterns[=a]: too small' },
};

function Words({ start, issues = new Map<string, IssueView[]>(), compact = false }: { start: TextRow[]; issues?: Map<string, IssueView[]>; compact?: boolean }) {
  const [rows, setRows] = useState(start);
  const editor = h(WordListEditor, { template: 'name.patterns', label: 'Mẫu tên', itemLabel: 'Mẫu', rows, onChange: setRows, compact });
  return h(FieldContext, { issues, required: new Set<string>(), children: editor });
}

describe('focus after a row moves, is deleted or added', () => {
  it('Down on a parent that has children keeps the focus on that parent\'s own Down button, not on a child\'s', async () => {
    serve();
    const user = userEvent.setup();
    showUnit('collection-children');
    await screen.findByText('Chưa đổi gì.');
    await user.click(screen.getByRole('button', { name: 'Chuyển dòng 1 của Mục cha xuống' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chuyển dòng 2 của Mục cha xuống' }));
  });

  it('Delete of a pattern set takes the focus to "Add" of the sets, not to the first "Add" of a set\'s own patterns', async () => {
    serve();
    const user = userEvent.setup();
    showUnit('naming');
    await screen.findByText('Chưa đổi gì.');
    const sets = screen.getByRole('group', { name: 'Bộ mẫu' });
    await user.click(within(sets).getByRole('button', { name: /^Xóa dòng 2 của Bộ mẫu$/ }));
    expect(document.activeElement).toBe(within(sets).getByRole('button', { name: 'Thêm dòng vào Bộ mẫu' }));
  });

  it('Delete in the Odoo columns takes the focus to its own "Add column" choice', async () => {
    serve();
    const user = userEvent.setup();
    showUnit('odoo-columns');
    await screen.findByText('Chưa đổi gì.');
    await user.click(within(screen.getByText('tags', { selector: 'code' }).closest('li')!).getByRole('button', { name: /^Xóa dòng/ }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Thêm cột cho trường tags' }));
  });

  it('adding while a search is active clears the search, so the new row is visible and has the focus', async () => {
    const user = userEvent.setup();
    renderUi(h(Words, { start: words(25), compact: true }));
    await user.type(screen.getByRole('searchbox'), 'word2');
    await user.click(screen.getByRole('button', { name: 'Thêm dòng vào Mẫu tên' }));
    const added = screen.getByRole('textbox', { name: 'Mẫu 26' });
    expect(added.closest('li')!.hasAttribute('hidden')).toBe(false);
    expect(document.activeElement).toBe(added);
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('');
  });
});

describe('an error under a one-box row', () => {
  it('shows once (not in the row block and again under the box)', () => {
    renderUi(h(Words, { start: [{ rid: 'a', text: '{name' }], issues: new Map([['name.patterns[]#a', [issue]]]) }));
    expect(screen.getAllByText('Không được để trống.')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Mẫu 1' }).getAttribute('aria-invalid')).toBe('true');
  });
});

describe('names for assistive technology', () => {
  it('each search box and its landmark say which list they search', () => {
    serve();
    showUnit('spelling');
    expect(screen.getByRole('search', { name: 'Tìm trong danh sách Từ trong tên sản phẩm' })).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'Tìm trong danh sách Từ trong mô tả' })).toBeTruthy();
  });

  it('a line of the Odoo table is a group named by its field', () => {
    serve();
    showUnit('odoo-columns');
    expect(within(screen.getByRole('group', { name: 'tags' })).getByLabelText(/^Tên cột trong file Odoo/)).toBeTruthy();
  });

  it('a read-only field that has an issue in several rows gives each its own id', () => {
    const issues = new Map([['columns[].field#a', [issue]], ['columns[].field#b', [issue]]]);
    renderUi(h(FieldContext, {
      issues, required: new Set<string>(),
      children: h('div', null, ['a', 'b'].map((rid) => h(RowScope, { key: rid, rid, children: h(ReadOnlyField, { template: 'columns[].field', label: 'Trường', value: rid }) }))),
    }));
    const ids = [...document.querySelectorAll('ul[id]')].map((el) => el.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
