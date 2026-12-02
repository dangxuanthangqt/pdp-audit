// @vitest-environment jsdom
// /rules/import, the edges: where the focus goes (it must never be taken from an open dialog), leaving the page with a
// draft open, a discard the server did not accept, a file the browser can no longer read.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportFlow } from '@/components/features/rules-edit/import/import-flow';
import { renderUi } from '../ui/helpers';
import { calls, fileInput, NO_CHANGE_TEXT, reviewing, rulesFile, sent, serve } from './import-flow-test-kit';

vi.mock('next/navigation', async (orig) => (await import('../pages/navigation-mock')).navigationMock(await orig<object>()));

afterEach(() => vi.unstubAllGlobals());

describe('focus', () => {
  it('moves to the result line after a check, and NOT back to the page when an apply fails inside the open dialog', async () => {
    const user = await reviewing({ apply: [500, { error: 'backup', code: 'BACKUP_FAILED' }] });
    const line = screen.getByText(/^Đã kiểm tra: \d+ đơn vị đổi\.$/);
    expect(document.activeElement).toBe(line);
    const refocus = vi.spyOn(line, 'focus'); // the dialog's own focus trap would hide a theft; watch the call
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do thay đổi' }), 'x');
    await user.click(within(dialog).getByRole('button', { name: 'Áp dụng' }));
    await within(dialog).findByRole('alert');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(refocus).not.toHaveBeenCalled();
  });
});

describe('leaving the page', () => {
  it('unmounting with an open draft that was not applied drops it on the server, even while the page closes (keepalive)', async () => {
    await reviewing();
    expect(sent('DELETE')).toHaveLength(0);
    cleanup(); // unmounts the screen
    const [drop] = sent('DELETE', '/api/rules/drafts/7');
    expect(drop?.init.keepalive).toBe(true);
  });

  it('an applied draft is not dropped', async () => {
    const user = await reviewing();
    await screen.findByText(NO_CHANGE_TEXT);
    await user.click(screen.getByRole('button', { name: 'Áp dụng thay đổi…' }));
    await user.type(screen.getByRole('textbox', { name: 'Lý do thay đổi' }), 'x');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Áp dụng' }));
    await screen.findByText('Đã nhập xong');
    cleanup();
    expect(sent('DELETE')).toHaveLength(0);
  });
});

describe('discarding', () => {
  it('a DELETE the server did not accept keeps the screen and says so; a draft the server no longer has is simply gone', async () => {
    const user = await reviewing({ del: [500, { error: 'boom' }] });
    await user.click(screen.getByRole('button', { name: 'Bỏ tệp này' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Chưa bỏ được tệp này. Kiểm tra app còn chạy rồi thử lại.');
    expect(screen.getByText(/^Đã kiểm tra: \d+ đơn vị đổi\.$/)).toBeTruthy();

    serve({ get: undefined, del: [404, { error: 'gone', code: 'DRAFT_NOT_FOUND' }] });
    await user.click(screen.getByRole('button', { name: 'Bỏ tệp này' }));
    await waitFor(() => expect(screen.queryByText(/^Đã kiểm tra: \d+ đơn vị đổi\.$/)).toBeNull());
  });
});

describe('a file the browser can no longer read', () => {
  it('says "choose the file again" and sends nothing (the file was moved or changed after it was chosen)', async () => {
    serve({});
    class UnreadableReader {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsArrayBuffer() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('FileReader', UnreadableReader);
    const user = userEvent.setup();
    renderUi(h(ImportFlow));
    await user.upload(fileInput(), rulesFile());
    await user.click(screen.getByRole('button', { name: 'Kiểm tra tệp' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Không đọc được tệp gửi lên. Chọn lại tệp.');
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });
});
