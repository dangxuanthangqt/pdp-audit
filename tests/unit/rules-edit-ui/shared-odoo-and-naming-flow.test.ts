// @vitest-environment jsdom
// The Odoo columns and the naming form of the shared settings editor (plan 261202-0025 phase 06): the banner, no Delete on a required
// column, "Add column" offering only what is missing, a repeated header under the later column's box, the banner and the note in the
// review; two pattern sets with one name, the name of an existing set shown as code. Real editor, fetch stubbed.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answer, checks, issue, serve, showUnit, stored } from './shared-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => {
  vi.unstubAllGlobals();
});

const row = (field: string) => screen.getByText(field, { selector: 'code' }).closest('li')!;
const header = (field: string) => within(row(field)).getByLabelText(/^Tên cột trong file Odoo/) as HTMLInputElement;
const reviewButton = () => screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement;

describe('the Odoo columns', () => {
  it('a banner that cannot be closed says a changed column affects the next load', async () => {
    serve();
    showUnit('odoo-columns');
    const banner = (await screen.findByText('Đổi cột ảnh hưởng lần nạp Odoo kế tiếp')).closest('[role="alert"]')!;
    expect(within(banner as HTMLElement).getByText(/khớp từng chữ với file Excel xuất từ Odoo/)).toBeTruthy();
    expect(within(banner as HTMLElement).queryByRole('button')).toBeNull();
  });

  it('the three fields the load cannot run without are marked in words and have no Delete; the others can be deleted; every field has its column so nothing can be added', async () => {
    serve();
    showUnit('odoo-columns');
    for (const field of ['record_id', 'bundle_component_sku', 'bundle_component_qty']) {
      expect(within(row(field)).getByText('Bắt buộc')).toBeTruthy();
      expect(within(row(field)).queryByRole('button', { name: /^Xóa dòng/ })).toBeNull();
    }
    expect(within(row('tags')).queryByText('Bắt buộc')).toBeNull();
    expect(within(row('tags')).getByRole('button', { name: /^Xóa dòng \d+ của Cột Odoo$/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Thêm cột/ })).toBeNull();
  });

  it('a deleted column can be added again: the choice offers only the fields that have none, and the new row takes the focus at its column name', async () => {
    serve();
    const user = userEvent.setup();
    showUnit('odoo-columns');
    await screen.findByText('Chưa đổi gì.');
    await user.click(within(row('tags')).getByRole('button', { name: /^Xóa dòng/ }));
    await user.click(within(row('occasion')).getByRole('button', { name: /^Xóa dòng/ }));
    const choice = screen.getByLabelText('Trường chưa có cột') as HTMLSelectElement;
    expect([...choice.options].map((o) => o.value).sort()).toEqual(['occasion', 'tags']);
    await user.selectOptions(choice, 'tags');
    await user.click(screen.getByRole('button', { name: 'Thêm cột cho trường tags' }));
    expect(document.activeElement).toBe(header('tags'));
    expect(header('tags').value).toBe('');
    expect([...(screen.getByLabelText('Trường chưa có cột') as HTMLSelectElement).options].map((o) => o.value)).toEqual(['occasion']);
    await vi.waitFor(() => {
      const columns = (checks().at(-1)!.body!.value as { columns: { field: string; header: string }[] }).columns;
      expect(columns.at(-1)).toEqual({ field: 'tags', header: '' });
      expect(columns.some((c) => c.field === 'occasion')).toBe(false);
    }, { timeout: 3000 });
  });

  it('a header two columns have: the error is under the header box of the later column, not the earlier', async () => {
    const error = issue('shared/odoo-columns', 'columns[field=tags].header', { sentence: { key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } } });
    serve({ check: (b) => ((b?.value as { columns: { field: string; header: string }[] }).columns.find((c) => c.field === 'tags')!.header === 'dup' ? answer({ blocking: [error] }) : answer()) });
    const user = userEvent.setup();
    showUnit('odoo-columns');
    await screen.findByText('Chưa đổi gì.');
    await user.clear(header('tags'));
    await user.type(header('tags'), 'dup');
    await vi.waitFor(() => expect(header('tags').getAttribute('aria-invalid')).toBe('true'), { timeout: 3000 });
    expect(header('sku').getAttribute('aria-invalid')).toBeNull();
    expect(within(row('tags')).getByText('Không được để trống.')).toBeTruthy();
  });

  it('the banner stays when the form folds into the review, and the note about the number is there', async () => {
    serve({ post: () => stored('shared/odoo-columns') });
    const user = userEvent.setup();
    showUnit('odoo-columns');
    await screen.findByText('Chưa đổi gì.');
    await user.type(header('tags'), 'x');
    await vi.waitFor(() => expect(reviewButton().disabled).toBe(false));
    await user.click(reviewButton());
    expect(await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeTruthy();
    expect(screen.getByText('Đổi cột ảnh hưởng lần nạp Odoo kế tiếp')).toBeTruthy();
    expect(screen.getByText(/Nhóm này không nằm trong các phép kiểm, nên 0 không có nghĩa là không ảnh hưởng gì\./)).toBeTruthy();
  });
});

describe('what the form does not let through', () => {
  it('naming: two pattern sets with one name say so under the box and lock Review (JSON holds one value per key)', async () => {
    serve();
    const user = userEvent.setup();
    showUnit('naming');
    await screen.findByText('Chưa đổi gì.');
    const sets = screen.getByRole('group', { name: 'Bộ mẫu' });
    await user.click(within(sets).getByRole('button', { name: 'Thêm dòng vào Bộ mẫu' }));
    await user.type(within(sets).getByLabelText(/^Tên bộ mẫu/, { selector: 'input' }), 'pack');
    expect(await screen.findByText('Tên này đã có ở bộ khác. Mỗi tên chỉ một bộ.')).toBeTruthy();
    expect(reviewButton().disabled).toBe(true);
  });

  it('naming: the name of a set that exists is shown as code and cannot be typed over', async () => {
    serve();
    showUnit('naming');
    const sets = screen.getByRole('group', { name: 'Bộ mẫu' });
    expect(within(sets).getByText('pack', { selector: 'code' })).toBeTruthy();
    expect(within(sets).getAllByText('Không đổi được tên của bộ đã có.')).toHaveLength(3);
    expect(within(sets).queryByLabelText(/^Tên bộ mẫu/, { selector: 'input' })).toBeNull();
  });
});
