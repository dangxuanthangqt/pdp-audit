// @vitest-environment jsdom
// /rules/import as a person walks it (part 1): choosing the file, a file refused in the browser, a refused file. The server is
// stubbed at fetch (import-flow-test-kit.ts). What matters: nothing is written before the last step, every refusal is said
// in words, and the same File is sent again when the person asks to check again.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportFlow } from '@/components/features/rules-edit/import/import-flow';
import { saveTextFile } from '@/components/features/rules-edit/review/issue-report-download';
import { renderUi } from '../ui/helpers';
import { calls, checked, fileInput as input, issue, rulesFile, sent, serve } from './import-flow-test-kit';

vi.mock('next/navigation', async (orig) => (await import('../pages/navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/rules-edit/review/issue-report-download', async (orig) => ({ ...(await orig<object>()), saveTextFile: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

describe('import flow: choosing the file', () => {
  it('starts with the four steps, the rule before choosing, and no way to apply', () => {
    serve({});
    renderUi(h(ImportFlow));
    const steps = screen.getByRole('list', { name: 'Các bước nhập tệp quy tắc' });
    expect(within(steps).getAllByRole('heading', { level: 2 }).map((e) => e.textContent)).toEqual([
      'Bước 1/4 · Chọn tệpChưa chọn tệp', 'Bước 2/4 · Kiểm tra tệpChưa tới bước này', 'Bước 3/4 · Xem thay đổiChưa tới bước này', 'Bước 4/4 · Xác nhận và áp dụngChưa tới bước này',
    ]);
    expect(screen.getByText('Tệp .json, tối đa 2 MB')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kiểm tra tệp' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: /Áp dụng/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Tải bộ quy tắc hiện tại' }).getAttribute('href')).toBe('/api/rules/export');
    expect(screen.getByRole('link', { name: 'Tải lược đồ' }).getAttribute('href')).toBe('/api/rules/schema');
    expect(screen.getByRole('link', { name: 'Cách viết tệp' }).getAttribute('href')).toBe('/guide/rule-file');
    expect(screen.getByRole('link', { name: 'Xem hướng dẫn' }).getAttribute('href')).toBe('/guide/rules#import');
  });

  it('a wrong extension, an empty file and a file over 2 MB are told at once and never sent', async () => {
    serve({});
    const user = userEvent.setup({ applyAccept: false });
    renderUi(h(ImportFlow));
    await user.upload(input(), new File(['x'], 'rules.txt'));
    expect(screen.getByRole('alert').textContent).toBe('Chỉ nhận tệp .json.');
    await user.upload(input(), new File([], 'rules.json'));
    expect(screen.getByRole('alert').textContent).toBe('Tệp trống.');
    await user.upload(input(), new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.json'));
    expect(screen.getByRole('alert').textContent).toBe('Tệp lớn hơn 2 MB nên không nhận.');
    expect(screen.getByRole('button', { name: 'Kiểm tra tệp' }).hasAttribute('disabled')).toBe(true);
    expect(calls).toEqual([]);
  });

  it('a send that fails keeps the file and says why under the drop zone', async () => {
    serve({ post: [415, { error: 'Send a .json file', code: 'bad-type' }] });
    const user = userEvent.setup();
    renderUi(h(ImportFlow));
    await user.upload(input(), rulesFile());
    await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Chỉ nhận tệp .json.');
    expect(screen.getByText(/Đã chọn:/).textContent).toContain('rules.json');
    expect(screen.getByRole('button', { name: 'Kiểm tra tệp' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('import flow: a refused file', () => {
  const refused = checked({ draftId: null, canApply: false, diff: [], blocking: [issue('product-types/a', 'price'), issue('product-types/a', 'name'), issue('shared/seasons', 'occasions')] });

  it('says nothing was imported, groups the errors by unit, and offers copy and the report; no apply, no review', async () => {
    serve({ post: [200, refused] });
    const user = userEvent.setup();
    renderUi(h(ImportFlow));
    await user.upload(input(), rulesFile());
    await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }));
    const summary = await screen.findByText('Tệp có 3 lỗi nên chưa nhập gì. Sửa tệp rồi chọn lại.');
    await waitFor(() => expect(document.activeElement).toBe(summary));
    expect(screen.getAllByText('Thiếu trường bắt buộc này.')).toHaveLength(3);
    expect(document.querySelectorAll('details')).toHaveLength(2);
    expect(screen.getAllByText(/Trong tệp: units\[0\]\.value\.price/)).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Áp dụng/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: /Bước 3\/4/ }).textContent).toContain('Chưa tới bước này');

    await user.click(screen.getAllByRole('button', { name: /^Sao chép dòng kỹ thuật của lỗi tại/ })[0]!);
    expect(await navigator.clipboard.readText()).toBe('product-types/a › price: Invalid input'); // user-event's clipboard
    expect(await screen.findByText('Đã sao chép')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Tải báo cáo lỗi' }));
    const [name, text] = vi.mocked(saveTextFile).mock.calls[0]!;
    expect(name).toBe('bao-cao-loi-rules.txt');
    expect(text).toContain('Tệp: rules.json');
    expect(text).toContain(`sha256: ${'a'.repeat(64)}`);
    expect(text).toContain('3 lỗi, 0 cảnh báo');
    expect(text).toContain('[Lỗi] Thiếu trường bắt buộc này.\nChỗ lỗi: product-types/a › price\nDòng kỹ thuật: product-types/a › price: Invalid input');
    expect(sent('POST')).toHaveLength(1); // nothing but the check went to the server
  });

  it('a file equal to the rules in use says there is nothing to import', async () => {
    serve({ post: [200, checked({ draftId: null, nothingChanged: true, diff: [] })] });
    const user = userEvent.setup();
    renderUi(h(ImportFlow));
    await user.upload(input(), rulesFile());
    await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }));
    expect(await screen.findByText('Tệp giống hệt quy tắc đang dùng nên không có gì để nhập. Chọn tệp khác.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn tệp khác' })).toBeTruthy();
  });
});
