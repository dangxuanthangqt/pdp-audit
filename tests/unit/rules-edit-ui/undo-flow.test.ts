// @vitest-environment jsdom
// The undo screen as a person walks it (rule import and editing phase 08): the draft is made ONCE when it opens (also under
// React's double effect), reviewed like any change, applied with a reason, Done; every refusal of the server in words; a
// draft that was not applied is dropped when the person leaves. The server is stubbed at fetch (import-flow-test-kit.ts).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UndoFlow } from '@/components/features/rules-edit/history/undo-flow';
import { renderUi } from '../ui/helpers';
import { router } from '../pages/navigation-mock';
import { checked, sent, serve, unit, type Route } from './import-flow-test-kit';

vi.mock('next/navigation', async (orig) => (await import('../pages/navigation-mock')).navigationMock(await orig<object>()));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  router.push.mockClear();
});

const undoCheck = (over = {}) => checked({ file: undefined, diff: [unit('product-types/lovepop-card', 'changed')], ...over });
const open = async (route: Route = {}, strict = true, initialReason?: string) => {
  serve({ post: [201, undoCheck()], ...route });
  const node = h(UndoFlow, { id: 12, initialReason });
  renderUi(strict ? h(StrictMode, null, node) : node);
};
const refused = (code: string, extra: object = {}): Route => ({ post: [409, { error: 'refused in English', code, ...extra }] });

describe('undo flow: the draft and its review', () => {
  it('makes the draft once on open, even when React runs the effect twice, and shows the review with the words of an undo', async () => {
    await open();
    expect(screen.getByRole('status').textContent).toBe('Đang tính thay đổi…');
    expect(await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).')).toBeTruthy();
    const posts = sent('POST', '/api/rules/drafts');
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0]!.body))).toEqual({ undoOf: 12 });
    expect(screen.getByRole('button', { name: 'Không hoàn tác' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Hoàn tác' })).toBeTruthy();
    expect(screen.getByText(/app sao lưu dữ liệu trước, rồi ghi một lần thay đổi nguồn Hoàn tác/)).toBeTruthy();
    expect(screen.queryByText(/tệp/i)).toBeNull();
  });

  it('applies with a reason: the dialog speaks of the undo, then Done says what was written and that the data was backed up (no toast)', async () => {
    await open({ apply: [200, { changeSetId: 15, rulesVersion: 4, backup: 'before-rules-change.db' }] });
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    const dialog = screen.getByRole('dialog', { name: 'Hoàn tác lần #12?' });
    await user.click(within(dialog).getByRole('button', { name: 'Hoàn tác' }));
    expect(within(dialog).getByText('Cần ghi lý do để áp dụng.')).toBeTruthy();
    expect(sent('POST', '/apply')).toHaveLength(0);
    expect(within(dialog).getByText('Ghi vào Lịch sử cùng số lần bị hoàn tác (#12). Tối đa 500 ký tự.')).toBeTruthy();
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do hoàn tác' }), 'Nhập nhầm tệp');
    await user.click(within(dialog).getByRole('button', { name: 'Hoàn tác' }));

    expect(await screen.findByText('Đã hoàn tác lần #12')).toBeTruthy();
    expect(JSON.parse(String(sent('POST', '/apply')[0]!.body))).toEqual({ reason: 'Nhập nhầm tệp' });
    expect(screen.getByText('Lần thay đổi #15: 1 đơn vị đổi lại.')).toBeTruthy();
    expect(screen.getByText('App đã sao lưu dữ liệu trước khi hoàn tác.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Xem trong Lịch sử/ }).getAttribute('href')).toBe('/rules/history?set=15');
    expect(screen.getByRole('link', { name: 'Về Lịch sử' }).getAttribute('href')).toBe('/rules/history');
    expect(screen.getAllByText('Đã hoàn tác lần #12')).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByText('Đã hoàn tác lần #12').closest('[tabindex="-1"]'));
    expect(sent('DELETE')).toHaveLength(0); // an applied draft is not dropped on the way out
  });

  it('the reason box opens with the text the shortcut after a save gave, and what is sent is that text unless the person changes it', async () => {
    await open({ apply: [200, { changeSetId: 15, rulesVersion: 4, backup: null }] }, false, 'Hoàn tác ngay sau khi lưu');
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    const dialog = screen.getByRole('dialog', { name: 'Hoàn tác lần #12?' });
    expect((within(dialog).getByRole('textbox', { name: 'Lý do hoàn tác' }) as HTMLTextAreaElement).value).toBe('Hoàn tác ngay sau khi lưu');
    await user.click(within(dialog).getByRole('button', { name: 'Hoàn tác' }));
    await screen.findByText('Đã hoàn tác lần #12');
    expect(JSON.parse(String(sent('POST', '/apply')[0]!.body))).toEqual({ reason: 'Hoàn tác ngay sau khi lưu' });
  });

  it('an undo that deletes profiles says so in red words: "Hoàn tác và xóa 1 hồ sơ"', async () => {
    await open({ post: [201, undoCheck({ diff: [unit('product-types/bouquet', 'removed')] })] });
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Hoàn tác sẽ xóa 1 hồ sơ')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Hoàn tác và xóa 1 hồ sơ' })).toBeTruthy();
  });

  it('errors found by the server at apply time: the refusal lists them and the draft is dropped', async () => {
    const issue = { code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit: 'product-types/bouquet', path: 'price', sentence: { key: 'ruleIssues.zod.required', params: {} }, location: { display: 'product-types/bouquet › price', filePointer: null, technical: 'x' } };
    await open({ apply: [409, { error: 'blocked', code: 'DRAFT_BLOCKED', blocking: [issue] }] }, false);
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do hoàn tác' }), 'x');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Hoàn tác lần #12 làm quy tắc có lỗi' })).toBeTruthy();
    await vi.waitFor(() => expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1));
  });

  it('"Không hoàn tác" drops the draft and goes back to the change set in the History', async () => {
    await open();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Không hoàn tác' }));
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/rules/history?set=12'));
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
  });

  it('a conflict at apply: the dialog says the rules moved; "Tính lại" drops the draft and makes a new one', async () => {
    await open({ apply: [409, { error: 'moved', code: 'RULES_VERSION_CONFLICT' }] }, false);
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do hoàn tác' }), 'x');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByText('Quy tắc vừa đổi')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Tính lại' }));
    await vi.waitFor(() => expect(sent('POST', '/api/rules/drafts')).toHaveLength(2));
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
  });

  it('two quick presses of "Tính lại" drop the draft once and ask once: no orphaned open draft', async () => {
    await open({ apply: [409, { error: 'moved', code: 'RULES_VERSION_CONFLICT' }] }, false);
    const user = userEvent.setup();
    await screen.findByText('Không sản phẩm nào đổi kết quả (đã thử trên 40 sản phẩm).');
    await user.click(screen.getByRole('button', { name: 'Hoàn tác…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do hoàn tác' }), 'x');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoàn tác' }));
    const again = await screen.findByRole('button', { name: 'Tính lại' });
    fireEvent.click(again);
    fireEvent.click(again);
    await screen.findByRole('button', { name: 'Không hoàn tác' });
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
    expect(sent('POST', '/api/rules/drafts')).toHaveLength(2); // the first draft and ONE new one
  });

  it('leaving the page with a draft that was not applied drops it on the server', async () => {
    await open({}, false);
    await screen.findByRole('button', { name: 'Không hoàn tác' });
    cleanup();
    expect(sent('DELETE', '/api/rules/drafts/7')).toHaveLength(1);
    expect(sent('DELETE', '/api/rules/drafts/7')[0]!.init.keepalive).toBe(true);
  });
});

describe('undo flow: a refusal is told in words, by its code', () => {
  const sets = (source: string) => [{ id: 14, at: '2026-12-02T14:05:00', actor: 'Linh', source, units: ['product-types/bouquet'] }];

  it('blocked by later change sets that can be undone: names them, links to open and to undo each, says to undo newest first; no draft was made', async () => {
    await open(refused('UNDO_BLOCKED', { blockedBy: sets('ui') }));
    const title = await screen.findByRole('heading', { level: 2, name: 'Chưa hoàn tác được lần #12' });
    expect(document.activeElement).toBe(title);
    expect(screen.getByText('Sau lần #12, 1 đơn vị của lần này còn được đổi ở:')).toBeTruthy();
    expect(screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Lần #14 · Sửa tay · Linh · 2026-12-02 14:05')).toBeTruthy();
    expect(screen.getByText('product-types/bouquet')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mở lần #14' }).getAttribute('href')).toBe('/rules/history?set=14');
    expect(screen.getByRole('link', { name: 'Hoàn tác lần #14' }).getAttribute('href')).toBe('/rules/history/14/undo');
    expect(screen.getByText('Hoàn tác các lần này từ mới nhất về cũ nhất, rồi quay lại.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Về Lịch sử' }).getAttribute('href')).toBe('/rules/history?set=12');
    expect(screen.queryByText(/refused in English/)).toBeNull();
    expect(sent('POST')).toHaveLength(1);
  });

  it('blocked by an upgrade (no undo of its own): no link to undo it, the way on is a hand edit or an import', async () => {
    await open(refused('UNDO_BLOCKED', { blockedBy: sets('upgrade') }));
    await screen.findByRole('heading', { name: 'Chưa hoàn tác được lần #12' });
    expect(screen.queryByRole('link', { name: /^Hoàn tác lần #14/ })).toBeNull();
    expect(screen.getByText(/sửa tay hoặc nhập tệp; cột Cũ của lần #12 cho thấy giá trị cũ\./)).toBeTruthy();
  });

  it('drifted, not possible', async () => {
    await open(refused('UNDO_DRIFT', { units: ['product-types/bouquet'] }));
    expect(await screen.findByText('product-types/bouquet không còn như lần #12 để lại: nó bị sửa ngoài app. App không đoán nên không hoàn tác.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Dữ liệu sau lần #12 đã bị sửa ngoài app' })).toBeTruthy();
    cleanup();
    await open(refused('UNDO_NOT_POSSIBLE'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Lần #12 không hoàn tác được' })).toBeTruthy();
    expect(await screen.findByText(/do app tự ghi .* nên không hoàn tác được\./)).toBeTruthy();
  });

  it('the rules would be left with errors (200, no draft): the errors listed; nothing left to undo: one sentence', async () => {
    const issue = { code: 'UNIT_SCHEMA_INVALID', severity: 'error' as const, unit: 'product-types/bouquet', path: 'price', sentence: { key: 'ruleIssues.zod.required', params: {} }, location: { display: 'product-types/bouquet › price', filePointer: null, technical: 'x' } };
    await open({ post: [200, undoCheck({ draftId: null, canApply: false, blocking: [issue] })] });
    expect(await screen.findByRole('heading', { level: 2, name: 'Hoàn tác lần #12 làm quy tắc có lỗi' })).toBeTruthy();
    expect(screen.getAllByText(/product-types\/bouquet/).length).toBeGreaterThan(0);
    cleanup();
    await open({ post: [200, undoCheck({ draftId: null, nothingChanged: true, diff: [] })] });
    expect(await screen.findByRole('heading', { level: 2, name: 'Không còn gì để hoàn tác' })).toBeTruthy();
    expect(screen.getByText('Quy tắc đang dùng đã giống như trước lần #12, không còn gì để hoàn tác.')).toBeTruthy();
  });

  it('any other failure: an error banner with "Thử lại", which asks again', async () => {
    await open({ post: [500, { error: 'boom' }] }, false);
    const user = userEvent.setup();
    expect(await screen.findByText('Chưa tính được thay đổi')).toBeTruthy();
    expect(screen.getByText('boom')).toBeTruthy();
    serve({ post: [201, undoCheck()] });
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('button', { name: 'Không hoàn tác' })).toBeTruthy();
    expect(sent('POST', '/api/rules/drafts')).toHaveLength(1);
  });
});
