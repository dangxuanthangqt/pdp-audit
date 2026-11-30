// @vitest-environment jsdom
// Group D review suggestions in the UI: S7 the hidden Odoo file input is not a tab stop, S8 an Excel download shows that
// it is working and says how it ended, S9 the rate-limit banner reads only the end of the 429 log, S11 a Done of products
// that are no longer in the data says so instead of hiding them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListingTable } from '@/components/features/listing/listing-table';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';
import { readLatestRateLimit } from '@/components/features/sources/load-sources';
import { OdooUploadForm } from '@/components/features/sources/odoo-upload-form';
import type { ProductView } from '@/lib/views/types';
import { mockFetch } from './fetch-mock';
import { goldenProducts } from './fixtures';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport(2000);

describe('S7 Odoo upload', () => {
  it('the visually hidden file input is not a tab stop; the visible button is', () => {
    renderPageUi(h(OdooUploadForm));
    expect(document.getElementById('odoo-file')!.getAttribute('tabindex')).toBe('-1');
    expect(screen.getByRole('button', { name: 'Chọn file .xlsx' })).toBeTruthy();
  });
});

describe('S8 Excel download', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows it is working, saves the file under the server name and says so', async () => {
    let finish: (r: Response) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; })));
    const created = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }));
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPageUi(h(ExcelDownloadLink, { href: '/api/export?collection=xmas', label: 'Xuất Excel' }));
    const link = screen.getByRole('link', { name: 'Xuất Excel' });
    expect(link.getAttribute('href')).toBe('/api/export?collection=xmas'); // still a plain link without JavaScript
    await userEvent.click(link);
    expect(link.getAttribute('aria-busy')).toBe('true');
    finish(new Response(new Uint8Array([1, 2]), { headers: { 'content-disposition': 'attachment; filename="pdp-audit-xmas-20261201-0900.xlsx"' } }));
    expect(await screen.findByText('Đã tải pdp-audit-xmas-20261201-0900.xlsx')).toBeTruthy();
    expect(created).toHaveBeenCalled();
    const saved = clicked.mock.contexts.find((a) => (a as HTMLAnchorElement).download) as HTMLAnchorElement;
    expect(saved.download).toBe('pdp-audit-xmas-20261201-0900.xlsx');
    expect(link.getAttribute('aria-busy')).toBeNull();
  });

  it('a failed export says why, in an error toast', async () => {
    mockFetch({ 'GET /api/export': { status: 400, body: { error: 'Invalid collection: not a valid collection handle' } } });
    renderPageUi(h(ExcelDownloadLink, { href: '/api/export?collection=..', label: 'Xuất Excel' }));
    await userEvent.click(screen.getByRole('link', { name: 'Xuất Excel' }));
    expect(await screen.findByText('Invalid collection: not a valid collection handle')).toBeTruthy();
    expect(screen.getByText('Không tải được file Excel')).toBeTruthy();
  });
});

describe('S9 rate-limit banner input', () => {
  it('reads the newest 429 from the end of a large log only', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-429-'));
    const before = process.env.PDP_DATA_DIR;
    process.env.PDP_DATA_DIR = dir;
    try {
      fs.mkdirSync(path.join(dir, 'logs'));
      const line = (t: string) => `${t}\tHTTP 429\thttps://www.lovepop.com/collections/x.json\tserver=cloudflare\tcf-ray=abc\tretry-after=60\tbody='blocked'\n`;
      fs.writeFileSync(path.join(dir, 'logs', 'rate_limits.log'), line('2026-11-01T09:00:00').repeat(40_000) + line('2026-12-01T08:59:00'));
      const read = vi.spyOn(fs.promises, 'readFile');
      expect((await readLatestRateLimit())?.time).toBe('2026-12-01T08:59:00');
      expect(read).not.toHaveBeenCalled();
    } finally {
      if (before === undefined) delete process.env.PDP_DATA_DIR;
      else process.env.PDP_DATA_DIR = before;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('no log yet: no entry', async () => {
    const before = process.env.PDP_DATA_DIR;
    process.env.PDP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-429-'));
    try {
      expect(await readLatestRateLimit()).toBeNull();
    } finally {
      process.env.PDP_DATA_DIR = before;
    }
  });
});

describe('S11 Done of products that are gone', () => {
  const sample = (n = 3): ProductView[] => goldenProducts(111).filter((p) => p.worst !== 'PASS').slice(0, n);

  it('bulk Done hides the products marked Done, keeps the skipped ones and names them', async () => {
    const products = sample();
    const [a, b] = products;
    mockFetch({ 'POST /api/signoffs': { body: { ok: true, done: 1, skipped: [b!.handle] } } });
    renderPageUi(h(ListingTable, { products, showDone: false, label: 'Sản phẩm' }));
    await userEvent.click(screen.getByRole('checkbox', { name: `Chọn ${a!.title}` }));
    await userEvent.click(screen.getByRole('checkbox', { name: `Chọn ${b!.title}` }));
    await userEvent.click(screen.getByRole('button', { name: /Đánh dấu Done \(2 sản phẩm\)/ }));
    expect(await screen.findByText(/1 sản phẩm không còn trong dữ liệu/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('link', { name: a!.title })).toBeNull());
    expect(screen.getByRole('link', { name: b!.title })).toBeTruthy();
  });

  it('a single Done of a product that is gone keeps it and shows why', async () => {
    const products = sample();
    mockFetch({ 'POST /api/signoffs': { body: { ok: true, done: 0, skipped: [products[0]!.handle] } } });
    renderPageUi(h(ListingTable, { products, showDone: false, label: 'Sản phẩm' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Done' })[0]!);
    expect(await screen.findByText(/không còn trong dữ liệu/)).toBeTruthy();
    expect(screen.getByRole('link', { name: products[0]!.title })).toBeTruthy();
  });
});
