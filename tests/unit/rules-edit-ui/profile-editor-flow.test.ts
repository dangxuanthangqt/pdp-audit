// @vitest-environment jsdom
// The profile form while it is being filled in (plan 261202-0025 phase 05): errors under the right box as the person types,
// the code of a new profile and the refusal of one that exists, a rename said out loud, a lost connection, a moved version,
// a missing value that is not shown on an untouched add page, and leaving with unsaved edits. Real form, fetch stubbed.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import viMessages from '@/messages/vi/index.ts';
import { duplicateOf } from '@/components/features/rules-edit/profile/profile-duplicate';
import { answer, checks, issue, profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
afterEach(() => {
  vi.unstubAllGlobals();
  router.push.mockClear();
  router.refresh.mockClear();
});

const UNIT = 'product-types/bouquet';
const SENTENCE = viMessages.ruleIssues.field.priceToken;
/** The first such group: the profile's own prices come before the rows of the title variants. */
const group = (name: RegExp) => screen.getAllByRole('group', { name })[0]!;
/** The form's check line (the live preview block has a status line of its own). */
const status = () => screen.getAllByRole('status').find((s) => s.getAttribute('aria-live') === 'polite' && s.textContent && !s.classList.contains('sr-only') && !s.closest('#live-sample-preview'));
const nonLicenseAmount = () => within(group(/^Bản thường/)).getByLabelText('Số tiền') as HTMLInputElement;

describe('checking while typing', () => {
  it('a text typed as a price: after a pause the sentence of the server sits under that box, the box is invalid and described by it, the status line counts it', async () => {
    serve({ check: (b) => ((b?.value as { price?: { prices?: { non_license?: unknown } } }).price?.prices?.non_license === 'abc' ? answer({ blocking: [issue(UNIT, 'price.prices.non_license')] }) : answer()) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    expect(await screen.findByText('Chưa đổi gì.')).toBeTruthy();
    await user.clear(nonLicenseAmount());
    await user.type(nonLicenseAmount(), 'abc');
    expect(await screen.findByText(SENTENCE, {}, { timeout: 3000 })).toBeTruthy();
    const box = nonLicenseAmount();
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(box.getAttribute('aria-describedby')!.split(' ').at(-1)!)?.textContent).toContain(SENTENCE);
    expect(within(group(/^Bản có bản quyền/)).getByRole('combobox', { name: /Cách nhập giá/ }).getAttribute('aria-invalid')).toBeNull();
    expect(status()?.textContent).toBe('Có 1 lỗi cần sửa.');
    expect(checks().at(-1)?.body).toMatchObject({ unit: UNIT, baseVersion: 3, check: true });
    expect((checks().at(-1)?.body?.value as { price: { prices: Record<string, unknown> } }).price.prices.non_license).toBe('abc');
    await user.clear(box);
    await user.type(box, '12,99');
    await vi.waitFor(() => expect(screen.queryByText(SENTENCE)).toBeNull(), { timeout: 3000 });
    expect(await screen.findByText('Chưa thấy lỗi.')).toBeTruthy();
    expect((checks().at(-1)?.body?.value as { price: { prices: Record<string, unknown> } }).price.prices.non_license).toBe(12.99);
  });

  it('errors that the form has no box for are collected at the top; errors of another profile in a block of their own', async () => {
    serve({ check: () => answer({ blocking: [issue(UNIT, ''), issue('product-types/gift-tag', 'name.patterns[=x]')] }) });
    showEditor(propsFor(profileOf('Bouquet')));
    expect(await screen.findByText('Lỗi chưa gắn được vào một ô')).toBeTruthy();
    expect(screen.getByText('Liên quan tới hồ sơ khác')).toBeTruthy();
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);
  });

  it('errors only in other profiles: Review the changes takes the focus to the block that lists them', async () => {
    serve({ post: () => answer({ blocking: [issue('product-types/gift-tag', 'name.pattern_set')] }) });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await screen.findByText('Chưa đổi gì.');
    await user.type(nonLicenseAmount(), '1');
    await vi.waitFor(() => expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(false));
    await user.click(screen.getByRole('button', { name: 'Xem thay đổi' }));
    const block = (await screen.findByText('Liên quan tới hồ sơ khác')).closest('section')!;
    await vi.waitFor(() => expect(block.contains(document.activeElement)).toBe(true));
  });

  it('a lost connection says so and Check again asks again', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await screen.findByText('Chưa đổi gì.');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    await user.type(nonLicenseAmount(), '1');
    expect(await screen.findByText('Chưa kiểm tra được vì không kết nối được.', {}, { timeout: 3000 })).toBeTruthy();
    serve();
    await user.click(screen.getByRole('button', { name: 'Kiểm tra lại' }));
    expect(await screen.findByText('Chưa thấy lỗi.')).toBeTruthy();
  });

  it('a version that moved: the banner with the set, "Open the new version" reloads, nothing more is checked and Review is locked', async () => {
    serve({ check: () => [409, { error: 'x', code: 'RULES_VERSION_CONFLICT' }] });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    expect(await screen.findByText('Quy tắc vừa đổi bởi bộ #12')).toBeTruthy();
    expect(screen.getByText(/Bộ #12 · Nhập từ file · 2026-12-02 09:30/)).toBeTruthy();
    expect(screen.getByText(/phần bạn đã gõ sẽ không được giữ/)).toBeTruthy();
    await user.type(nonLicenseAmount(), '1');
    expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Mở lại bản mới' }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(checks()).toHaveLength(1);
  });

  it('nothing changed: Review is locked and the status line says so', async () => {
    serve();
    showEditor(propsFor(profileOf('Bouquet')));
    expect(await screen.findByText('Chưa đổi gì.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('the code of the profile', () => {
  it('a new profile: nothing is sent until there is a code; a code that exists is refused in the box with the way to that profile, and nothing is sent for it', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(null));
    expect(screen.getByText('Nhập tên cấu hình thì mới kiểm được.')).toBeTruthy();
    await user.type(screen.getByLabelText(/^Cấu hình/), 'Bouquet');
    expect(await screen.findByText(/Đã có hồ sơ dùng mã bouquet\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Mở hồ sơ đó/ }).getAttribute('href')).toBe('/rules/product-types/bouquet/edit');
    expect(screen.getByLabelText(/^Cấu hình/).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Mã hồ sơ này đã có hồ sơ khác dùng.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(true);
    await new Promise((r) => setTimeout(r, 600));
    expect(checks().filter((c) => c.body?.unit === 'product-types/bouquet')).toEqual([]);
  });

  it('a free code is shown as typed, and the check goes out under it', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(null));
    await user.type(screen.getByLabelText(/^Cấu hình/), 'Bouquet Plus');
    expect(screen.getByText('Mã trong đường dẫn: bouquet-plus')).toBeTruthy();
    await vi.waitFor(() => expect(checks().at(-1)?.body?.unit).toBe('product-types/bouquet-plus'), { timeout: 3000 });
  });

  it('on the add page a "changed" answer from the server means the code exists after all: refused, with the same words', async () => {
    serve({ check: (b) => answer({ diff: [{ unit: b!.unit!, kind: 'product-type', change: 'changed', leaves: [] }] }) });
    const user = userEvent.setup();
    showEditor(propsFor(null));
    await user.type(screen.getByLabelText(/^Cấu hình/), 'Brand New');
    expect(await screen.findByText(/Đã có hồ sơ dùng mã brand-new\./, {}, { timeout: 3000 })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('a rename is said in words and sent under the old code; only the case changing is not a rename', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await screen.findByText('Chưa đổi gì.');
    const box = screen.getByLabelText(/^Cấu hình/);
    await user.type(box, ' Plus');
    expect(screen.getByText('Đổi tên hồ sơ')).toBeTruthy();
    expect(screen.getByText(/Mã hồ sơ đổi từ bouquet sang bouquet-plus\./)).toBeTruthy();
    await vi.waitFor(() => expect(checks().at(-1)?.body).toMatchObject({ unit: UNIT, value: { configuration: 'Bouquet Plus' } }), { timeout: 3000 });
    await user.clear(box);
    await user.type(box, 'BOUQUET');
    expect(screen.queryByText('Đổi tên hồ sơ')).toBeNull();
    expect(screen.getByText('Mã trong đường dẫn giữ nguyên: bouquet')).toBeTruthy();
  });
});

describe('a renamed profile', () => {
  it('the server answers under the NEW unit (and the old one): both are this profile, so each error lands under its box, none in "other profiles"', async () => {
    serve({
      check: (b) => (b?.unit === UNIT && (b.value as { configuration?: string }).configuration === 'Bouquet Plus'
        ? answer({ blocking: [issue('product-types/bouquet-plus', 'price.prices.non_license'), issue(UNIT, 'group', { sentence: { key: 'ruleIssues.zod.invalid_value', params: { allowed: '"card"' } } })] })
        : answer()),
    });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await screen.findByText('Chưa đổi gì.');
    await user.type(screen.getByLabelText(/^Cấu hình/), ' Plus');
    expect(await screen.findByText(SENTENCE, {}, { timeout: 3000 })).toBeTruthy();
    expect(nonLicenseAmount().getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(nonLicenseAmount().getAttribute('aria-describedby')!.split(' ').at(-1)!)?.textContent).toContain(SENTENCE);
    expect((screen.getByLabelText(/^Nhóm/) as HTMLSelectElement).getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByText('Liên quan tới hồ sơ khác')).toBeNull();
    expect(screen.queryByText('Lỗi chưa gắn được vào một ô')).toBeNull();
    expect(status()?.textContent).toBe('Có 2 lỗi cần sửa.');
  });
});

describe('the add page before anything is typed', () => {
  it('"missing" errors are not shown on boxes nobody touched, nor counted; a wrong value is', async () => {
    serve({ check: () => answer({ blocking: [issue('product-types/brand-new', 'group', { sentence: { key: 'ruleIssues.zod.required', params: {} } }), issue('product-types/brand-new', 'configuration', { sentence: { key: 'ruleIssues.field.configurationNeedsLetterOrDigit', params: {} } })] }) });
    const user = userEvent.setup();
    showEditor(propsFor(null));
    await user.type(screen.getByLabelText(/^Cấu hình/), 'Brand New');
    expect(await screen.findByText('Có 1 lỗi cần sửa.', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText(viMessages.ruleIssues.zod.required)).toBeNull();
    expect(screen.getByText(viMessages.ruleIssues.field.configurationNeedsLetterOrDigit)).toBeTruthy();
  });

  it('a duplicate starts from the copied values, with an empty configuration and the banner that names the profile it came from', () => {
    serve();
    showEditor(propsFor(duplicateOf(profileOf('Bouquet')), { mode: 'new', duplicateOf: 'Bouquet' }));
    expect(screen.getByText(/^Đang nhân bản từ Bouquet\. Nhập tên cấu hình mới\.$/)).toBeTruthy();
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/^Nhóm/) as HTMLSelectElement).value).toBe('floral');
    expect(screen.queryByText(/Vi · /)).toBeNull();
  });
});

describe('leaving with unsaved edits', () => {
  it('a click on an inside link asks first; Cancel stays, Leave goes; without edits nothing is asked', async () => {
    serve();
    const user = userEvent.setup();
    const { container } = showEditor(propsFor(profileOf('Bouquet')));
    const link = document.createElement('a');
    link.href = '/rules/history';
    link.textContent = 'Lịch sử ngoài';
    container.append(link);
    await user.click(link);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.type(nonLicenseAmount(), '1');
    await user.click(link);
    const dialog = await screen.findByRole('dialog', { name: 'Rời trang này?' });
    expect(within(dialog).getByText(/Bạn đã sửa hồ sơ nhưng chưa lưu/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(router.push).not.toHaveBeenCalled();
    await user.click(link);
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Rời đi' }));
    expect(router.push).toHaveBeenCalledWith('/rules/history');
  });
});
