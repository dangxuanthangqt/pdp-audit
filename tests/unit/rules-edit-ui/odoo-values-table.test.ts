// @vitest-environment jsdom
// The "New Odoo values" block with its actions (plan 261202-0025 phase 07): "Mark as seen" only on a value still new, the box
// that says what will happen, the note, the three answers of the server (marked, already marked, failure), the status line,
// focus after the refresh, the way to "Create profile" with the Combobox inside a Dialog, the state before any Odoo load.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACK_NOTE_MAX as LIB_NOTE_MAX } from '@/lib/odoo-values/acknowledge-odoo-values';
import { ACK_NOTE_MAX } from '@/components/features/rules-edit/odoo-values/odoo-value-api';
import { ToastProvider } from '@/components/ui/toast';
import { UnknownOdooValuesBlock } from '@/components/features/rules-reports/unknown-odoo-values-block';
import type { UnknownOdooValueRow, UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { renderUi, seriousViolations } from '../ui/helpers';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
beforeEach(() => router.refresh.mockClear());
afterEach(() => vi.unstubAllGlobals());

const row = (over: Partial<UnknownOdooValueRow>): UnknownOdooValueRow => ({
  field: 'license_name', value: 'Bluey', products: 12, isNew: true, withoutProfile: false, firstSeenAt: null, firstSeenSource: null, lastSeenAt: null, lastSeenSource: 'x.xlsx|2026-11-11', current: true, ...over,
});
const PROFILES = [{ slug: 'assorted-pack', configuration: 'Assorted Pack' }, { slug: 'bouquet', configuration: 'Bouquet' }, { slug: 'gift-tag', configuration: 'Gift Tag' }];
const ROWS = [
  row({}),
  row({ field: 'product_configuration', value: 'Wrap Pack', products: 11, withoutProfile: true }),
  row({ field: 'product_configuration', value: 'Not Set', products: 394, isNew: false, withoutProfile: true }),
  row({ field: 'recipient', value: 'Grandpa', products: 2 }),
  row({ field: 'occasion', value: 'Bluey Day', products: 1, current: false }),
];
const data = (values: UnknownOdooValueRow[], currentSource: string | null = 'x.xlsx|2026-11-11'): UnknownOdooValues => ({ values, total: values.length, byField: {}, currentSource, namedByRules: 0 });
const show = (values = ROWS, currentSource: string | null = 'x.xlsx|2026-11-11') => renderUi(h(UnknownOdooValuesBlock, { data: data(values, currentSource), profiles: PROFILES }));

function serve(answer: [number, unknown] | Error) {
  const fetchMock = vi.fn(async (...args: [string, RequestInit?]) => {
    void args;
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer[1]), { status: answer[0], headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const sentBody = (f: ReturnType<typeof serve>) => JSON.parse(String(f.mock.calls[0]![1]!.body)) as Record<string, unknown>;

describe('the actions of each row', () => {
  it('Mark as seen only on a value still new; Create profile only on a configuration; a link to the group form for recipient and occasion', () => {
    show();
    expect(screen.getAllByRole('button', { name: /^Đã xem / }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Đã xem License: Bluey', 'Đã xem Cấu hình: Wrap Pack', 'Đã xem Người nhận: Grandpa', 'Đã xem Dịp: Bluey Day',
    ]);
    expect(screen.getAllByRole('button', { name: /^Tạo hồ sơ cho / }).map((b) => b.textContent)).toEqual(['Tạo hồ sơ', 'Tạo hồ sơ']);
    expect(screen.getByRole('link', { name: 'Thêm vào Người nhận: Grandpa' }).getAttribute('href')).toBe('/rules/shared/recipients/edit');
    expect(screen.getByRole('link', { name: 'Thêm vào Dịp: Bluey Day' }).getAttribute('href')).toBe('/rules/shared/seasons/edit');
    expect(screen.getByRole('columnheader', { name: 'Việc làm' })).toBeTruthy();
    const notSet = screen.getByRole('row', { name: /Not Set/ });
    expect(within(notSet).queryByRole('button', { name: /^Đã xem/ })).toBeNull();
    expect(within(notSet).getByRole('button', { name: 'Tạo hồ sơ cho Not Set' })).toBeTruthy();
  });

  it('the visible text starts every accessible name (label in name)', () => {
    show();
    for (const el of [...screen.getAllByRole('button', { name: /^(Đã xem|Tạo hồ sơ)/ }), ...screen.getAllByRole('link', { name: /^Thêm vào/ })]) {
      expect(el.getAttribute('aria-label')!.startsWith(el.textContent!)).toBe(true);
    }
  });

  it('the note limit is the library one', () => {
    expect(ACK_NOTE_MAX).toBe(LIB_NOTE_MAX);
  });
});

describe('Mark as seen', () => {
  it('opens a box that says what happens; Cancel closes it and sends nothing', async () => {
    const f = serve([200, { acknowledged: 1 }]);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
    const dialog = await screen.findByRole('dialog', { name: 'Đánh dấu đã xem' });
    expect(within(dialog).getByText(/Giá trị này sẽ không hiện ở khung này và ở banner Dashboard nữa\. Kết quả kiểm tra không đổi\./)).toBeTruthy();
    expect(within(dialog).getByText('License:')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(f).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
  });

  it('sends field, value and the note; says it in the status line; refreshes the page; focus goes to the next row', async () => {
    const f = serve([200, { acknowledged: 1 }]);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('textbox', { name: 'Ghi chú (không bắt buộc)' }).getAttribute('maxlength')).toBe('200');
    await user.type(within(dialog).getByRole('textbox'), 'priced like Disney');
    expect(within(dialog).getByText('18/200')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(f.mock.calls[0]![0]).toBe('/api/odoo-values/ack');
    expect(sentBody(f)).toEqual({ field: 'license_name', value: 'Bluey', note: 'priced like Disney' });
    expect(screen.getByRole('status').textContent).toBe('Đã đánh dấu đã xem: Bluey');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('no note: none is sent; "already marked" (0) is said, not shown as an error', async () => {
    const f = serve([200, { acknowledged: 0 }]);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Đã xem Người nhận: Grandpa' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(sentBody(f)).toEqual({ field: 'recipient', value: 'Grandpa' });
    expect(screen.getByRole('status').textContent).toBe('Giá trị này đã được đánh dấu trước đó.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a refusal or a lost connection: the box stays open with the message in an alert, the note is kept, nothing is refreshed; a retry works', async () => {
    serve([400, { error: 'Invalid request: field: not a tracked Odoo field' }]);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'keep me');
    await user.click(within(dialog).getByRole('button', { name: 'Đánh dấu' }));
    expect((await within(dialog).findByRole('alert')).textContent).toContain('not a tracked Odoo field');
    expect((within(dialog).getByRole('textbox') as HTMLInputElement).value).toBe('keep me');
    expect(router.refresh).not.toHaveBeenCalled();
    serve(new TypeError('offline'));
    await user.click(within(dialog).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toMatch(/Không kết nối được/));
    serve([200, { acknowledged: 1 }]);
    await user.click(within(dialog).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
  });

  it('after the refresh brings the rows without the marked one, focus goes to the row that followed it (or the block heading when it was last)', async () => {
    serve([200, { acknowledged: 1 }]);
    const user = userEvent.setup();
    const view = show();
    await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    view.rerender(h(ToastProvider, null, h(UnknownOdooValuesBlock, { data: data(ROWS.slice(1)), profiles: PROFILES })));
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Đã xem Cấu hình: Wrap Pack'));

    await user.click(screen.getByRole('button', { name: 'Đã xem Dịp: Bluey Day' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đánh dấu' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    view.rerender(h(ToastProvider, null, h(UnknownOdooValuesBlock, { data: data(ROWS.slice(1, 4)), profiles: PROFILES })));
    await waitFor(() => expect(document.activeElement?.id).toBe('unknown-odoo-values-title'));
  });
});

describe('Create profile', () => {
  it('a searchable "Start from" inside the box: Blank profile first, the suggestions, then every profile; the link carries from and configuration', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Tạo hồ sơ cho Wrap Pack' }));
    const dialog = await screen.findByRole('dialog', { name: /^Tạo hồ sơ cho Wrap Pack/ });
    const open = within(dialog).getByRole('link', { name: 'Mở form' });
    expect(open.getAttribute('href')).toBe('/rules/product-types/new?configuration=Wrap+Pack');
    await user.click(within(dialog).getByRole('combobox', { name: 'Bắt đầu từ' }));
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Hồ sơ trống', 'Assorted Pack (gợi ý)', 'Bouquet', 'Gift Tag']);
    await user.type(screen.getByRole('combobox', { name: 'Tìm hồ sơ mẫu' }), 'gift');
    await user.click(await screen.findByRole('option', { name: 'Gift Tag' }));
    expect(within(dialog).getByRole('combobox', { name: 'Bắt đầu từ' }).textContent).toBe('Gift Tag');
    expect(screen.getByRole('dialog')).toBeTruthy(); // picking did not close the box
    expect(within(dialog).getByRole('link', { name: 'Mở form' }).getAttribute('href')).toBe('/rules/product-types/new?from=gift-tag&configuration=Wrap+Pack');
  });

  it('a configuration with & / " in it is encoded; Blank profile again drops `from`', async () => {
    const user = userEvent.setup();
    show([row({ field: 'product_configuration', value: 'A&B/"C"', withoutProfile: true })]);
    await user.click(screen.getByRole('button', { name: /^Tạo hồ sơ cho / }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Bắt đầu từ' }));
    await user.click(await screen.findByRole('option', { name: 'Bouquet' }));
    const href = within(dialog).getByRole('link', { name: 'Mở form' }).getAttribute('href')!;
    expect(href).toBe('/rules/product-types/new?from=bouquet&configuration=A%26B%2F%22C%22');
    expect(new URL(href, 'http://x').searchParams.get('configuration')).toBe('A&B/"C"');
    await user.click(within(dialog).getByRole('combobox', { name: 'Bắt đầu từ' }));
    await user.click(await screen.findByRole('option', { name: 'Hồ sơ trống' }));
    expect(within(dialog).getByRole('link', { name: 'Mở form' }).getAttribute('href')).toBe('/rules/product-types/new?configuration=A%26B%2F%22C%22');
  });

  it('Cancel closes the box and gives the focus back to the button that opened it', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Tạo hồ sơ cho Wrap Pack' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tạo hồ sơ cho Wrap Pack' }));
  });
});

describe('the states of the block', () => {
  it('no Odoo file loaded and nothing listed: says so with the way to Data sources, not "no new values"', () => {
    show([], null);
    expect(screen.getByText('Chưa nạp file Odoo')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mở Nguồn dữ liệu' }).getAttribute('href')).toBe('/sources');
    expect(screen.queryByText('Không có giá trị Odoo mới')).toBeNull();
  });

  it('a file loaded and nothing listed: "No new Odoo values"; rows of an older load only are still listed with their buttons', () => {
    const view = show([], 'x.xlsx|2026-11-11');
    expect(screen.getByText('Không có giá trị Odoo mới')).toBeTruthy();
    expect(screen.queryByText('Chưa nạp file Odoo')).toBeNull();
    view.unmount();
    show([row({ current: false })], null);
    expect(screen.getByText('Chỉ ở lần nạp cũ')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Đã xem License: Bluey' })).toBeTruthy();
    expect(screen.queryByText('Chưa nạp file Odoo')).toBeNull();
  });

  it('axe: 0 serious or critical with the table, with the Mark as seen box open, and with the Create profile box open', async () => {
    const user = userEvent.setup();
    const view = show();
    expect(await seriousViolations(view.container)).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
    expect(await seriousViolations(await screen.findByRole('dialog'))).toEqual([]);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Tạo hồ sơ cho Wrap Pack' }));
    expect(await seriousViolations(await screen.findByRole('dialog'))).toEqual([]);
  });
});
