// @vitest-environment jsdom
// The shared settings editor while it is filled in and reviewed (plan 261202-0025 phase 06): checked as it is typed under the
// unit `shared/<name>`, an empty number box is no key, errors under the right box (also inside a folded row, which opens by
// itself), errors of other units in a block with a way to them, the review, Back keeping what was typed, applying, a moved
// version, and leaving with unsaved edits. (The Odoo columns and the naming form: shared-odoo-and-naming-flow.test.ts.)
// Real editor and review blocks, fetch stubbed.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import viMessages from '@/messages/vi/index.ts';
import { answer, checks, issue, reviews, sent, serve, showUnit, stored } from './shared-editor-test-kit';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
afterEach(() => {
  vi.unstubAllGlobals();
  router.push.mockClear();
  router.refresh.mockClear();
});

const SENTENCE = viMessages.ruleIssues.field.priceToken;
const reviewButton = () => screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement;
const formElement = (): HTMLFormElement => document.querySelector('form[aria-label="Biểu mẫu cấu hình chung"]')!;
const oldSku = () => screen.getByLabelText(/^SKU cũ tối đa/) as HTMLInputElement;

describe('checking while typing', () => {
  it('opens checked once as `shared/<name>` against the version, "nothing changed", Review locked', async () => {
    serve();
    showUnit('thresholds');
    expect(await screen.findByText('Chưa đổi gì.')).toBeTruthy();
    expect(checks()).toHaveLength(1);
    expect(checks()[0]!.body).toMatchObject({ unit: 'shared/thresholds', baseVersion: 3, check: true, value: { old_sku_max: 5000, wreath_new_min: 5000, min_paragraph_words: 12 } });
    expect(reviewButton().disabled).toBe(true);
  });

  it('an empty number box is no key; text goes as typed; the sentence of the server sits under that box and the box is invalid', async () => {
    serve({ check: (b) => ((b?.value as { old_sku_max?: unknown }).old_sku_max === 'abc' ? answer({ blocking: [issue('shared/thresholds', 'old_sku_max')] }) : answer()) });
    const user = userEvent.setup();
    showUnit('thresholds');
    await screen.findByText('Chưa đổi gì.');
    await user.clear(oldSku());
    await vi.waitFor(() => expect(checks().at(-1)!.body!.value).not.toHaveProperty('old_sku_max'), { timeout: 3000 });
    await user.type(oldSku(), 'abc');
    expect(await screen.findByText(SENTENCE, {}, { timeout: 3000 })).toBeTruthy();
    expect(oldSku().getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(oldSku().getAttribute('aria-describedby')!.split(' ').at(-1)!)?.textContent).toContain(SENTENCE);
    expect((screen.getByLabelText(/^Số từ tối thiểu/) as HTMLInputElement).getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Có 1 lỗi cần sửa.')).toBeTruthy();
  });

  it('a version that moved: the banner with the set, Open the new version reloads, Review is locked', async () => {
    serve({ check: () => [409, { error: 'x', code: 'RULES_VERSION_CONFLICT' }] });
    const user = userEvent.setup();
    showUnit('thresholds');
    expect(await screen.findByText('Quy tắc vừa đổi bởi bộ #12')).toBeTruthy();
    expect(screen.getByText(/sau lúc bạn mở trang này/)).toBeTruthy();
    await user.type(oldSku(), '1');
    expect(reviewButton().disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Mở lại bản mới' }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('errors of other units go to a block of their own with a chip to each unit; errors without a box go to the top', async () => {
    serve({
      check: () => answer({ blocking: [issue('product-types/bouquet-pack', 'name.pattern_set'), issue('shared/naming', '')], warnings: [issue('catalog/DESC-D1', 'params[0]', { severity: 'warning' })] }),
    });
    showUnit('naming');
    expect(await screen.findByText('Liên quan tới hồ sơ khác')).toBeTruthy();
    expect(screen.getByText('Lỗi chưa gắn được vào một ô')).toBeTruthy();
    const links = screen.getAllByRole('link', { name: /Mở/ }).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/rules/shared#shared-naming', '/rules#bouquet-pack', '/rules/catalog#DESC-D1']);
  });
});

describe('Review with errors only in other units', () => {
  it('the focus goes to the block that lists them (the announcement says it moved)', async () => {
    serve({ post: () => answer({ blocking: [issue('product-types/bouquet-pack', 'name.pattern_set')] }) });
    const user = userEvent.setup();
    showUnit('thresholds');
    await screen.findByText('Chưa đổi gì.');
    await user.type(oldSku(), '1');
    await vi.waitFor(() => expect(reviewButton().disabled).toBe(false));
    await user.click(reviewButton());
    const block = (await screen.findByText('Liên quan tới hồ sơ khác')).closest('section')!;
    await vi.waitFor(() => expect(block.contains(document.activeElement)).toBe(true));
    expect((document.activeElement as HTMLElement).tabIndex).toBe(-1);
  });
});

describe('Review the changes', () => {
  async function toReview(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText('Chưa đổi gì.');
    await user.clear(oldSku());
    await user.type(oldSku(), '5001');
    await vi.waitFor(() => expect(reviewButton().disabled).toBe(false));
    await user.click(reviewButton());
  }

  it('sends the real call under `shared/<name>` (no check flag), folds the form, and shows no note for a group the checks read', async () => {
    serve({ post: () => stored('shared/thresholds') });
    const user = userEvent.setup();
    showUnit('thresholds');
    await toReview(user);
    expect(await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeTruthy();
    expect(reviews()[0]!.body).toMatchObject({ unit: 'shared/thresholds', baseVersion: 3, value: { old_sku_max: 5001 } });
    expect(reviews()[0]!.body).not.toHaveProperty('check');
    expect(formElement().hasAttribute('hidden')).toBe(true);
    expect(screen.getByText('Đang xem thay đổi của nhóm này.')).toBeTruthy();
    expect(screen.queryByText(/không nằm trong các phép kiểm/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/tệp|hồ sơ này/);
  });

  it('Back to editing drops the draft and brings the form back with what was typed', async () => {
    serve({ post: () => stored('shared/thresholds') });
    const user = userEvent.setup();
    showUnit('thresholds');
    await toReview(user);
    await user.click(await screen.findByRole('button', { name: 'Quay lại sửa' }));
    await vi.waitFor(() => expect(formElement().hasAttribute('hidden')).toBe(false));
    expect(sent('DELETE', '/api/rules/drafts/9')).toHaveLength(1);
    expect(oldSku().value).toBe('5001');
  });

  it('applying says which change set, and where to go on', async () => {
    serve({ post: () => stored('shared/thresholds') });
    const user = userEvent.setup();
    showUnit('thresholds');
    await toReview(user);
    await screen.findByText('Đã kiểm tra: 1 đơn vị đổi.');
    await user.click(await screen.findByRole('button', { name: 'Áp dụng thay đổi…' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'ngưỡng mới');
    await user.click(within(dialog).getByRole('button', { name: /^Áp dụng$/ }));
    expect(await screen.findByText('Đã lưu cấu hình')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Về cấu hình chung/ }).getAttribute('href')).toBe('/rules/shared#shared-thresholds');
    expect(screen.getByRole('link', { name: /Sửa tiếp/ }).getAttribute('href')).toBe('/rules/shared/thresholds/edit');
    expect(screen.getByRole('link', { name: 'Hoàn tác' }).getAttribute('href')).toBe('/rules/history/13/undo?reason=Ho%C3%A0n+t%C3%A1c+ngay+sau+khi+l%C6%B0u');
    expect(screen.getByRole('link', { name: /Xem trong Lịch sử/ }).getAttribute('href')).toBe('/rules/history?set=13');
  });
});

describe('long lists and rows with an issue', () => {
  it('an issue inside a folded occasion opens that occasion by itself, under the box it is about; the others stay folded', async () => {
    const warning = issue('shared/seasons', 'occasions[occasion=Christmas].fixed', { severity: 'warning', sentence: { key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } } });
    serve({ check: () => answer({ warnings: [warning] }) });
    showUnit('seasons');
    const christmas = screen.getByText(/^Christmas · 12-25$/).closest('details') as HTMLDetailsElement;
    await vi.waitFor(() => expect(christmas.open).toBe(true), { timeout: 3000 });
    expect(within(christmas).getByText('Không được để trống.')).toBeTruthy();
    expect((screen.getByText(/^Thanksgiving · 4th thu nov$/).closest('details') as HTMLDetailsElement).open).toBe(false);
  });

  it('spelling: 277 words in compact rows with a search box; searching hides rows without deleting them and a row with an issue stays', async () => {
    const dup = issue('shared/spelling', 'brand_words[3]', { severity: 'warning', sentence: { key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } } });
    serve({ check: () => answer({ warnings: [dup] }) });
    const user = userEvent.setup();
    showUnit('spelling');
    const brand = screen.getByRole('group', { name: 'Từ trong tên sản phẩm' });
    await within(brand).findByText('Không được để trống.', {}, { timeout: 3000 });
    expect(within(brand).getAllByRole('textbox', { name: /^Từ \d+$/ })).toHaveLength(174);
    const search = within(brand).getByRole('searchbox');
    await user.type(search, 'zzzzzz');
    const word4 = within(brand).getByRole('textbox', { name: 'Từ 4', hidden: true }).closest('li')!;
    expect(word4.hasAttribute('hidden')).toBe(false);
    expect(within(brand).getByRole('textbox', { name: 'Từ 5', hidden: true }).closest('li')!.hasAttribute('hidden')).toBe(true);
    expect(within(brand).getAllByRole('textbox', { hidden: true }).filter((b) => (b as HTMLInputElement).type === 'text')).toHaveLength(174);
  });
});

describe('leaving with unsaved edits', () => {
  it('a click on an inside link asks first, in the words of this page; Leave goes; without edits nothing is asked', async () => {
    serve();
    const user = userEvent.setup();
    const { container } = showUnit('thresholds');
    const link = document.createElement('a');
    link.href = '/rules/history';
    link.textContent = 'Lịch sử ngoài';
    container.append(link);
    await user.click(link);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.type(oldSku(), '1');
    await user.click(link);
    const dialog = await screen.findByRole('dialog', { name: 'Rời trang này?' });
    expect(within(dialog).getByText('Bạn đã sửa cấu hình nhưng chưa lưu. Rời đi thì phần đã sửa sẽ mất.')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Rời đi' }));
    expect(router.push).toHaveBeenCalledWith('/rules/history');
  });
});
