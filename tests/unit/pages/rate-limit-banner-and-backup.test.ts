// @vitest-environment jsdom
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rateLimitBanner } from '@/components/features/sources/rate-limit-banner';
import { BackupButton } from '@/components/features/settings/backup-button';
import { mockFetch } from './fetch-mock';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/server', () => ({ connection: async () => {} }));
// The dismissal cookie the request carries: tests set `requestCookies.dismissed`.
const requestCookies: { dismissed?: string } = {};
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'rate-limit-dismissed' && requestCookies.dismissed ? { name, value: requestCookies.dismissed } : undefined) }),
}));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport();

let dataDir = '';
const saved = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-banner-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  delete requestCookies.dismissed;
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...saved };
});

/** Local naive timestamp like the tool writes it, `minutesAgo` before now. */
const stamp = (minutesAgo: number): string => {
  const d = new Date(Date.now() - minutesAgo * 60_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const writeLog = (minutesAgo: number) => {
  fs.mkdirSync(path.join(dataDir, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'logs', 'rate_limits.log'), `${stamp(minutesAgo)}\tHTTP 429\thttps://www.lovepop.com/x\tserver=cloudflare\tcf-ray=a\tretry-after=30\tbody='x'\n`);
};

describe('rateLimitBanner (layout banners slot)', () => {
  it('shows nothing when there was no 429', async () => {
    expect(await rateLimitBanner()).toBeNull();
  });

  it('warns, with a link to the log, when the last 429 is less than an hour old', async () => {
    writeLog(5);
    renderPageUi((await rateLimitBanner())!);
    expect(screen.getByRole('alert').textContent).toContain('lovepop.com đang chặn công cụ (HTTP 429)');
    expect(screen.getByRole('link', { name: 'Xem log' }).getAttribute('href')).toBe('/sources#rate-limits');
  });

  it('closes with the ✕ and remembers the block in a cookie', async () => {
    writeLog(5);
    renderPageUi((await rateLimitBanner())!);
    await userEvent.click(screen.getByRole('button', { name: /^(Đóng|Dismiss)/ }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.cookie).toContain('rate-limit-dismissed=');
  });

  it('stays hidden for a block the user closed, and returns for a newer one', async () => {
    writeLog(5);
    requestCookies.dismissed = String(Date.now()); // closed after the block
    expect(await rateLimitBanner()).toBeNull();
    requestCookies.dismissed = String(Date.now() - 60 * 60_000); // closed before this block
    expect(await rateLimitBanner()).not.toBeNull();
  });

  it('stays quiet for an old 429 (the evidence remains on the Sources page)', async () => {
    writeLog(3 * 60);
    expect(await rateLimitBanner()).toBeNull();
  });
});

describe('BackupButton', () => {
  it('posts to /api/backup and shows the file name in a toast and under the button', async () => {
    const api = mockFetch({ 'POST /api/backup': { body: { ok: true, file: 'audit-20261201-101500.db', bytes: 3_145_728, integrity: 'ok', removed: 0 } } });
    renderPageUi(h(BackupButton));
    await userEvent.click(screen.getByRole('button', { name: 'Sao lưu database ngay' }));
    await waitFor(() => expect(api.callsTo('POST', '/api/backup')).toHaveLength(1));
    expect(await screen.findByText('Đã sao lưu: audit-20261201-101500.db')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('3.0 MB');
  });

  it('reports a failed backup in an error toast and can be retried', async () => {
    mockFetch({ 'POST /api/backup': { status: 500, body: { error: 'disk is full' } } });
    renderPageUi(h(BackupButton));
    await userEvent.click(screen.getByRole('button', { name: 'Sao lưu database ngay' }));
    expect(await screen.findByText('disk is full')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sao lưu database ngay' })).toHaveProperty('disabled', false);
  });
});
