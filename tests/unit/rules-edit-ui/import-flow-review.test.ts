// @vitest-environment jsdom
// /rules/import as a person walks it (part 2): review, the reason, a conflict, a refusal, Done, discarding, leaving the page.
// The server is stubbed at fetch (import-flow-test-kit.ts).
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checked, NO_CHANGE_TEXT, reviewing, sent, state, unit } from './import-flow-test-kit';

vi.mock('next/navigation', async (orig) => (await import('../pages/navigation-mock')).navigationMock(await orig<object>()));

afterEach(() => vi.unstubAllGlobals());

describe('import flow: review and apply', () => {
  it('shows the three cards in units, folds the check to "file is valid" and waits for the impact before Apply opens', async () => {
    await reviewing({ get: state({ status: 'queued' }) });
    const dl = document.querySelector('dl')!;
    expect(within(dl as HTMLElement).getAllByRole('definition').map((e) => e.textContent)).toEqual(['0', '1', '0']);
    expect(screen.getByRole('heading', { level: 2, name: /Bước 2\/4/ }).textContent).toContain('Tệp hợp lệ');
    expect(screen.getByText('Đang chờ tới lượt tính…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Chờ tính xong ảnh hưởng rồi áp dụng.')).toBeTruthy();
    // the plain summary sits above the detail and counts the same unit
    expect(screen.getByRole('heading', { name: 'Tóm tắt' }).nextElementSibling!.textContent).toBe('Sửa 1 hồ sơ sản phẩm');
  });

  it('without a reason it says so and sends nothing; with one it applies, then shows Done (no toast, no undo promise) with the way to the History row', async () => {
    const user = await reviewing();
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    const dialog = screen.getByRole('dialog', { name: 'Áp dụng thay đổi này?' });
    await user.click(within(dialog).getByRole('button', { name: 'Áp dụng' }));
    expect(within(dialog).getByText('Cần ghi lý do để áp dụng.')).toBeTruthy();
    expect(sent('POST', '/apply')).toHaveLength(0);
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'Giá mới');
    await user.click(within(dialog).getByRole('button', { name: 'Áp dụng' }));

    expect(await screen.findByText('Đã nhập xong')).toBeTruthy();
    expect(JSON.parse(String(sent('POST', '/apply')[0]!.body))).toEqual({ reason: 'Giá mới' });
    expect(screen.getByText('Lần thay đổi #12: 1 đơn vị đổi.')).toBeTruthy();
    expect(screen.getByText('App đã sao lưu dữ liệu trước khi nhập.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Xem trong Lịch sử/ }).getAttribute('href')).toBe('/rules/history?set=12');
    expect(screen.queryByRole('button', { name: /Hoàn tác/ })).toBeNull();
    expect(screen.queryByText(/hoàn tác/i)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByText('Đã nhập xong')).toHaveLength(1); // the block says it, no toast says it twice
  });

  it('a conflict turns the dialog into its explanation; checking again sends the SAME file and drops the old draft', async () => {
    const user = await reviewing({ apply: [409, { error: 'moved', code: 'RULES_VERSION_CONFLICT' }] });
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do thay đổi' }), 'Giá mới');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng' }));
    expect(await screen.findByText('Quy tắc vừa đổi')).toBeTruthy();
    const firstSend = sent('POST', '/api/rules/drafts')[0]!.body as FormData;

    await user.click(screen.getByRole('button', { name: 'Kiểm lại tệp' }));
    await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.');
    const sends = sent('POST', '/api/rules/drafts');
    expect(sends).toHaveLength(2);
    expect((sends[1]!.body as FormData).get('file')).toBe(firstSend.get('file'));
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    expect((screen.getByRole('textbox', { name: 'Lý do thay đổi' }) as HTMLTextAreaElement).value).toBe('Giá mới');
  });

  it('another refusal is told inside the dialog, which stays open for a retry', async () => {
    const user = await reviewing({ apply: [500, { error: 'The backup before the change failed', code: 'BACKUP_FAILED' }] });
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do thay đổi' }), 'x');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng' }));
    const alert = await within(screen.getByRole('dialog')).findByRole('alert');
    expect(alert.textContent).toContain('Không sao lưu được dữ liệu nên chưa đổi gì.');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('a full file that deletes a product type warns with its name, and the button says how many are deleted', async () => {
    const full = checked({ file: { fileName: 'rules.json', scope: 'full', rulesVersion: 3, sha256: 'b'.repeat(64) }, diff: [unit('product-types/old-card', 'removed'), unit('product-types/lovepop-card', 'changed')] });
    const user = await reviewing({ post: [201, full] });
    expect(await screen.findByText('Tệp là bộ đầy đủ: 1 hồ sơ sẽ bị xóa')).toBeTruthy();
    expect(screen.getByText(/Hồ sơ không có trong tệp bị xóa khỏi quy tắc: old-card\./)).toBeTruthy();
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng và xóa 1 hồ sơ' })).toBeTruthy();
  });

  it('"Bỏ tệp này" drops the draft on the server and goes back to choosing', async () => {
    const user = await reviewing();
    await user.click(screen.getByRole('button', { name: 'Bỏ tệp này' }));
    await screen.findByText('Chưa chọn tệp', { selector: 'span' });
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
    expect(screen.queryByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeNull();
  });
});
