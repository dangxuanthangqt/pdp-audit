// @vitest-environment jsdom
// "Your note" on a catalog rule's card (plan 261202-0025 phase 07): the note (line breaks kept), its decision and who/when,
// "No note yet", the editor opening in place with focus in the box, the counter, the decision rule checked before sending, the
// body of the PUT, a failure kept in the editor, Cancel, Delete behind a question, the status line and focus after each.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_NOTE_MAX } from '@/components/features/rules-edit/catalog-notes/catalog-note-api';
import { CatalogNoteView, type CatalogNoteData } from '@/components/features/rules-edit/catalog-notes/catalog-note-view';
import { NOTE_MAX } from '@/lib/rules/catalog-notes/catalog-note-schema';
import { renderUi, seriousViolations } from '../ui/helpers';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
beforeEach(() => router.refresh.mockClear());
afterEach(() => vi.unstubAllGlobals());

const RULE = 'PRICE-REF-PACK';
const NOTE: CatalogNoteData = { note: 'line one\nline two', decision: { decided_by: 'Vi', decided_on: '2026-12-02', source: 'chat' }, updatedAt: '2026-12-02T09:30:00', updatedBy: 'Vi' };
const show = (note: CatalogNoteData | null, unreadable = false) => renderUi(h(CatalogNoteView, { ruleId: RULE, note, unreadable, actor: 'dang', today: '2026-12-03' }));

function serve(answer: [number, unknown] | Error = [200, {}]) {
  const f = vi.fn(async (...args: [string, RequestInit?]) => {
    void args;
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer[1]), { status: answer[0], headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', f);
  return f;
}
const sent = (f: ReturnType<typeof serve>) => ({ url: f.mock.calls[0]![0], method: f.mock.calls[0]![1]!.method, body: JSON.parse(String(f.mock.calls[0]![1]!.body ?? '{}')) as unknown });
const editor = () => screen.getByRole('textbox', { name: 'Nội dung ghi chú' }) as HTMLTextAreaElement;

describe('the note block', () => {
  it('no note: "No note yet" and a button to add; with a note: the text with its line breaks, the decision, who and when, and a button to edit', () => {
    const view = show(null);
    expect(screen.getByRole('heading', { level: 4, name: 'Ghi chú của bạn' })).toBeTruthy();
    expect(screen.getByText('Chưa có ghi chú.')).toBeTruthy();
    const add = screen.getByRole('button', { name: `Thêm ghi chú ${RULE}` });
    expect(add.textContent).toBe('Thêm ghi chú');
    view.unmount();
    show(NOTE);
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'line one\nline two')).toBeTruthy();
    expect(screen.getByText(/Quyết định: Vi · 2026-12-02/)).toBeTruthy();
    expect(screen.getByText('Cập nhật 2026-12-02 bởi Vi')).toBeTruthy();
    const edit = screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` });
    expect(edit.textContent).toBe('Sửa ghi chú');
  });

  it('notes that could not be read: one line, no button; and the limit is the library one', () => {
    show(null, true);
    expect(screen.getByText('Không đọc được ghi chú.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(CATALOG_NOTE_MAX).toBe(NOTE_MAX);
  });
});

describe('the editor', () => {
  it('opens in place with the focus in the box, a counter and the decision folded; Cancel closes it and the focus goes back to the button', async () => {
    const f = serve();
    const user = userEvent.setup();
    show(NOTE);
    await user.click(screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` }));
    await waitFor(() => expect(document.activeElement).toBe(editor()));
    expect(editor().value).toBe('line one\nline two');
    expect(editor().getAttribute('maxlength')).toBe('2000');
    expect(screen.getByText('17/2000')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xóa ghi chú' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` })));
    expect(f).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('saves the note alone (trimmed, no decision key) → PUT, refresh, status line, focus on the button', async () => {
    const f = serve();
    const user = userEvent.setup();
    show(null);
    await user.click(screen.getByRole('button', { name: `Thêm ghi chú ${RULE}` }));
    expect(screen.queryByRole('button', { name: 'Xóa ghi chú' })).toBeNull(); // nothing to delete yet
    await user.type(editor(), '  needs a check\nwith Vi ');
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(sent(f)).toEqual({ url: `/api/rules/catalog-notes/${RULE}`, method: 'PUT', body: { note: 'needs a check\nwith Vi' } });
    expect(screen.getByRole('status').textContent).toBe('Đã lưu ghi chú.');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: `Thêm ghi chú ${RULE}` })));
  });

  it('the decision: "Fill in: me, today" writes the name and date of the page; the PUT carries it; one part alone is refused here, nothing sent', async () => {
    const f = serve();
    const user = userEvent.setup();
    show(null);
    await user.click(screen.getByRole('button', { name: `Thêm ghi chú ${RULE}` }));
    await user.type(editor(), 'note');
    await user.click(screen.getByText('Quyết định')); // unfold the decision
    await user.type(screen.getByLabelText('Nguồn'), 'meeting');
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Điền một phần của quyết định thì phải điền cả Người quyết và Nguồn.');
    expect(f).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Điền: tôi, hôm nay' }));
    expect((screen.getByLabelText('Người quyết') as HTMLInputElement).value).toBe('dang');
    expect((screen.getByLabelText('Nguồn') as HTMLInputElement).value).toBe('Edited in the app');
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(sent(f).body).toEqual({ note: 'note', decision: { decided_by: 'dang', decided_on: '2026-12-03', source: 'Edited in the app' } });
  });

  it('an empty note is not sent; a server refusal or a lost connection stays in the editor in an alert and keeps what was typed', async () => {
    serve([400, { error: 'Invalid request: note: too long' }]);
    const user = userEvent.setup();
    show(null);
    await user.click(screen.getByRole('button', { name: `Thêm ghi chú ${RULE}` }));
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Hãy viết ghi chú trước khi lưu.');
    expect(editor().getAttribute('aria-invalid')).toBe('true');
    await user.type(editor(), 'keep me');
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('note: too long'));
    expect(editor().value).toBe('keep me');
    expect(router.refresh).not.toHaveBeenCalled();
    serve(new TypeError('offline'));
    await user.click(screen.getByRole('button', { name: 'Lưu ghi chú' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Không kết nối được/));
    expect(editor().value).toBe('keep me');
  });

  it('Delete asks first (Cancel sends nothing); Delete again → DELETE, refresh, status line, focus on the button', async () => {
    const f = serve();
    const user = userEvent.setup();
    show(NOTE);
    await user.click(screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` }));
    await user.click(screen.getByRole('button', { name: 'Xóa ghi chú' }));
    const ask = await screen.findByRole('dialog', { name: 'Xóa ghi chú này?' });
    expect(within(ask).getByText(/Ghi chú của PRICE-REF-PACK sẽ bị xóa\. Quyết định của lập trình viên và kết quả kiểm tra không đổi\./)).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(f).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Xóa ghi chú' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa ghi chú' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(sent(f)).toMatchObject({ url: `/api/rules/catalog-notes/${RULE}`, method: 'DELETE' });
    expect(screen.getByRole('status').textContent).toBe('Đã xóa ghi chú.');
    // (The refresh is a stand-in here, so the card still has its note: the button stays "Edit note".)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` })));
  });

  it('axe: 0 serious or critical with a note, with the editor open and with the delete question open', async () => {
    const user = userEvent.setup();
    const view = show(NOTE);
    expect(await seriousViolations(view.container)).toEqual([]);
    await user.click(screen.getByRole('button', { name: `Sửa ghi chú ${RULE}` }));
    await user.click(screen.getByText('Quyết định'));
    expect(await seriousViolations(view.container)).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Xóa ghi chú' }));
    expect(await seriousViolations(await screen.findByRole('dialog'))).toEqual([]);
  });
});
