// @vitest-environment jsdom
// From "Review the changes" to the written change (plan 261202-0025 phase 05): the real call that keeps a draft, the form folded
// away (and still there, with what was typed), the review blocks with the profile's own words, Back to editing, delete as the
// same review, the reason, a moved version at apply time, errors found on the real call. Real form and review blocks, fetch stubbed.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answer, calls, issue, profileOf, propsFor, reviews, sent, serve, showEditor, stored } from './profile-editor-test-kit';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
afterEach(() => {
  vi.unstubAllGlobals();
  router.refresh.mockClear();
});

const UNIT = 'product-types/bouquet';
/** The form element itself: a hidden element has no accessible name, so it is not found by role. */
const form = (): HTMLFormElement => document.querySelector('form[aria-label="Biểu mẫu hồ sơ sản phẩm"]')!;
const reviewButton = () => screen.getByRole('button', { name: 'Xem thay đổi' });
async function changeGroup(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByText('Chưa đổi gì.');
  await user.selectOptions(screen.getByLabelText(/^Nhóm/), 'card');
  await vi.waitFor(() => expect((reviewButton() as HTMLButtonElement).disabled).toBe(false));
}

describe('Review the changes', () => {
  it('sends the real call (no check flag) under the unit and version, then folds the form (hidden and inert, still in the page) and shows the review', async () => {
    serve({ post: () => stored(UNIT) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    expect(await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeTruthy();
    expect(reviews()).toHaveLength(1);
    expect(reviews()[0]!.body).toMatchObject({ unit: UNIT, baseVersion: 3, value: { group: 'card' } });
    expect(reviews()[0]!.body).not.toHaveProperty('check');
    expect(form().hasAttribute('hidden')).toBe(true);
    expect(form().hasAttribute('inert')).toBe(true);
    expect(screen.getByText('Đang xem thay đổi của hồ sơ này.')).toBeTruthy();
    expect(screen.getByText('Ảnh hưởng tới sản phẩm')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByText('Đã kiểm tra: 1 đơn vị đổi.'));
    expect(screen.queryByRole('button', { name: 'Bỏ tệp này' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/tệp/);
  });

  it('Back to editing drops the draft on the server and brings the form back with what was typed', async () => {
    serve({ post: () => stored(UNIT) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    await user.click(await screen.findByRole('button', { name: 'Quay lại sửa' }));
    await vi.waitFor(() => expect(form().hasAttribute('hidden')).toBe(false));
    expect(sent('DELETE', '/api/rules/drafts/9')).toHaveLength(1);
    expect((screen.getByLabelText(/^Nhóm/) as HTMLSelectElement).value).toBe('card');
  });

  it('nothing differs from the rules in use: said in place, no review', async () => {
    serve({ post: () => answer({ nothingChanged: true }) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    expect(await screen.findByText('Chưa đổi gì so với quy tắc đang dùng.')).toBeTruthy();
    expect(form().hasAttribute('hidden')).toBe(false);
  });

  it('errors on the real call: no review, the issues go under their boxes, the focus jumps to the first, and it is said', async () => {
    serve({ post: () => answer({ blocking: [issue(UNIT, 'price.prices.non_license')] }) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    await screen.findAllByText(/./, { selector: 'ul li p' });
    const first = (await vi.waitFor(() => {
      const el = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      expect(el).toBeTruthy();
      return el!;
    }));
    await vi.waitFor(() => expect(document.activeElement).toBe(first));
    expect(first.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('Có 1 lỗi. Đã chuyển tới ô đầu tiên.')).toBeTruthy();
    expect(form().hasAttribute('hidden')).toBe(false);
    expect(sent('DELETE')).toEqual([]);
  });

  it('a moved version on the real call is the conflict banner', async () => {
    serve({ post: () => [409, { error: 'x', code: 'RULES_VERSION_CONFLICT' }] });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    expect(await screen.findByText('Quy tắc vừa đổi bởi bộ #12')).toBeTruthy();
  });

  it('on the add page a real answer that CHANGES the unit means the code exists: the draft is dropped and nothing is reviewed', async () => {
    serve({ post: (b) => stored(b!.unit!) });
    const user = userEvent.setup();
    showEditor(propsFor(null));
    await user.type(screen.getByLabelText(/^Cấu hình/), 'Brand New');
    await user.selectOptions(screen.getByLabelText(/^Nhóm/), 'card');
    await vi.waitFor(() => expect((reviewButton() as HTMLButtonElement).disabled).toBe(false));
    await user.click(reviewButton());
    expect(await screen.findByText(/Đã có hồ sơ dùng mã brand-new\./)).toBeTruthy();
    await vi.waitFor(() => expect(sent('DELETE', '/api/rules/drafts/9')).toHaveLength(1));
    expect(screen.queryByText('Đang xem thay đổi của hồ sơ này.')).toBeNull();
  });
});

describe('Review the changes again', () => {
  it('when the new attempt does not reach a review, the form comes back with what it found (no review of a dead draft stays)', async () => {
    let n = 0;
    serve({ post: () => (++n === 1 ? stored(UNIT) : answer({ blocking: [issue(UNIT, 'price.prices.non_license')] })), state: { draft: { id: 9, status: 'open' }, now: { stale: true }, impact: { status: 'queued' } } });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    await user.click(await screen.findByRole('button', { name: 'Xem thay đổi lại' }));
    await vi.waitFor(() => expect(form().hasAttribute('hidden')).toBe(false));
    expect(reviews()).toHaveLength(2);
    expect(sent('DELETE', '/api/rules/drafts/9')).toHaveLength(1);
    expect(screen.queryByText('Đang xem thay đổi của hồ sơ này.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Áp dụng thay đổi…' })).toBeNull();
    // the issues reach their boxes a moment after the form is back: wait for them, as the test above does
    await vi.waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).toBeTruthy());
  });

  it('when it reaches a review again, the new draft is the one shown', async () => {
    let n = 0;
    serve({ post: () => stored(UNIT, { draftId: ++n === 1 ? 9 : 10 }), state: { draft: { id: 9, status: 'open' }, now: { stale: true }, impact: { status: 'queued' } } });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    await user.click(await screen.findByRole('button', { name: 'Xem thay đổi lại' }));
    await vi.waitFor(() => expect(reviews()).toHaveLength(2));
    expect(screen.getByText('Đang xem thay đổi của hồ sơ này.')).toBeTruthy();
    expect(sent('DELETE', '/api/rules/drafts/9')).toHaveLength(1);
  });
});

describe('Apply', () => {
  async function toApply(user: ReturnType<typeof userEvent.setup>) {
    showEditor(propsFor(profileOf('Bouquet')));
    await changeGroup(user);
    await user.click(reviewButton());
    const apply = await screen.findByRole('button', { name: 'Áp dụng thay đổi…' });
    await vi.waitFor(() => expect((apply as HTMLButtonElement).disabled).toBe(false));
    await user.click(apply);
    return screen.findByRole('dialog', { name: 'Áp dụng thay đổi này?' });
  }

  it('asks for a reason in words about "a change", sends it, and ends in the Done block with the ways on; nothing is stopped afterwards', async () => {
    serve({ post: () => stored(UNIT) });
    const user = userEvent.setup();
    const dialog = await toApply(user);
    expect(within(dialog).getByText('Ghi vào Lịch sử cùng thay đổi này. Tối đa 500 ký tự.')).toBeTruthy();
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'đổi nhóm');
    await user.click(within(dialog).getByRole('button', { name: /^Áp dụng$/ }));
    expect(await screen.findByText('Đã lưu hồ sơ')).toBeTruthy();
    expect(sent('POST', '/apply')[0]!.body).toEqual({ reason: 'đổi nhóm' });
    expect(screen.getByText('Lần thay đổi #13: 1 đơn vị đổi.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Xem trong Lịch sử/ }).getAttribute('href')).toBe('/rules/history?set=13');
    expect(screen.getByRole('link', { name: 'Hoàn tác' }).getAttribute('href')).toBe('/rules/history/13/undo?reason=Ho%C3%A0n+t%C3%A1c+ngay+sau+khi+l%C6%B0u');
    expect(screen.getByRole('link', { name: /Về danh sách hồ sơ/ }).getAttribute('href')).toBe('/rules#bouquet');
    expect(screen.getByRole('link', { name: /Sửa tiếp/ }).getAttribute('href')).toBe('/rules/product-types/bouquet/edit');
    expect(screen.queryByRole('form')).toBeNull();
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);
  });

  it('a version that moved at apply time: the dialog says who changed it, keeps the reason, and Open the new version reloads', async () => {
    serve({ post: () => stored(UNIT), apply: [409, { error: 'x', code: 'RULES_VERSION_CONFLICT' }] });
    const user = userEvent.setup();
    const dialog = await toApply(user);
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'giữ lý do');
    await user.click(within(dialog).getByRole('button', { name: /^Áp dụng$/ }));
    expect(await screen.findByText('Quy tắc vừa đổi bởi bộ #12')).toBeTruthy();
    expect(screen.getByText(/phần bạn đã gõ sẽ không được giữ/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Mở lại bản mới' }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('a refusal of the server is told in the dialog in the profile\'s words', async () => {
    serve({ post: () => stored(UNIT), apply: [409, { error: 'x', code: 'DRAFT_NOT_OPEN' }] });
    const user = userEvent.setup();
    const dialog = await toApply(user);
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'x');
    await user.click(within(dialog).getByRole('button', { name: /^Áp dụng$/ }));
    expect(await within(dialog).findByText('Thay đổi này đã được áp dụng hoặc đã hủy. Xem thay đổi lại nếu cần.')).toBeTruthy();
  });
});

describe('Delete', () => {
  it('is only at the foot of the edit page, sends the profile as null, and goes through the same review with a red button that counts the profile', async () => {
    serve({ post: () => answer({ draftId: 9, diff: [{ unit: UNIT, kind: 'product-type', change: 'removed', leaves: [{ path: '', old: { configuration: 'Bouquet' } }] }] }) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await screen.findByText('Chưa đổi gì.');
    expect(screen.getByRole('heading', { level: 2, name: 'Xóa hồ sơ' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Xóa hồ sơ' }));
    expect(await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeTruthy();
    expect(reviews()[0]!.body).toEqual({ unit: UNIT, value: null, baseVersion: 3 });
    const apply = await screen.findByRole('button', { name: 'Áp dụng thay đổi…' });
    await vi.waitFor(() => expect((apply as HTMLButtonElement).disabled).toBe(false));
    await user.click(apply);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Hồ sơ này sẽ bị xóa')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Áp dụng và xóa 1 hồ sơ' })).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    await user.click(screen.getByRole('button', { name: 'Quay lại sửa' }));
    await vi.waitFor(() => expect(form().hasAttribute('hidden')).toBe(false));
    expect(calls.filter((c) => c.url.endsWith('/apply'))).toEqual([]);
  });

  it('the add page has no Delete', () => {
    serve();
    showEditor(propsFor(null));
    expect(screen.queryByRole('button', { name: 'Xóa hồ sơ' })).toBeNull();
  });
});
