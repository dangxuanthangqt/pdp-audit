// @vitest-environment jsdom
// The add page opened from a new Odoo configuration (`/rules/product-types/new?configuration=…`, plan 261202-0025 phase 07):
// the configuration filled in, the banner that says where it came from (with the products of the loaded Odoo file), a copy
// (`from`) kept, "Review the changes" open at once for a copy, a configuration that already has a profile refused in the form,
// and a value that is too long, empty or odd handled. Seed rules, throwaway data dir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NewProfilePage from '@/app/(pages)/rules/product-types/new/page';
import { configurationParam, loadProfileEdit, MAX_CONFIGURATION_PARAM } from '@/components/features/rules-edit/profile/load-profile-edit';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-new-profile-cfg-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

const add = async (params: Record<string, string | string[]>) => NewProfilePage({ searchParams: Promise.resolve(params) });
const loadOdooProducts = (configuration: string, n: number) => {
  const insert = getDbHandle().sqlite.prepare("INSERT INTO odoo_products (sku, configuration, data) VALUES (?, ?, '{}')");
  for (let i = 0; i < n; i++) insert.run(`SKU-${configuration}-${i}`, configuration);
};

describe('configurationParam', () => {
  it('trimmed; empty, blank, repeated (an array), missing or over 200 characters is ignored', () => {
    expect(configurationParam('  Wrap Pack ')).toBe('Wrap Pack');
    expect(configurationParam('A&B/"C"')).toBe('A&B/"C"');
    expect(configurationParam('x'.repeat(MAX_CONFIGURATION_PARAM))).toHaveLength(MAX_CONFIGURATION_PARAM);
    for (const raw of ['', '   ', 'x'.repeat(MAX_CONFIGURATION_PARAM + 1), ['a', 'b'], undefined]) expect(configurationParam(raw)).toBeUndefined();
  });
});

describe('loadProfileEdit with a configuration', () => {
  it('fills the configuration in a blank profile, the baseline is the blank one, and counts the loaded products with it', async () => {
    loadOdooProducts('Wrap Pack', 3);
    const loaded = await loadProfileEdit({ mode: 'new', configuration: 'Wrap Pack' });
    if (loaded.state !== 'ok') throw new Error('not ok');
    expect(loaded.data).toMatchObject({ value: { configuration: 'Wrap Pack' }, baseline: null, duplicateOf: null, fromOdoo: { configuration: 'Wrap Pack', products: 3 } });
  });

  it('keeps a copy: the values of `from`, the new configuration, and the baseline is the copy without it; no loaded product: products null', async () => {
    const loaded = await loadProfileEdit({ mode: 'new', from: 'bouquet', configuration: 'Giant Card' });
    if (loaded.state !== 'ok') throw new Error('not ok');
    expect(loaded.data).toMatchObject({ value: { configuration: 'Giant Card', group: 'floral' }, baseline: { configuration: '' }, duplicateOf: 'Bouquet', fromOdoo: { products: null } });
    expect(JSON.stringify(loaded.data.value)).not.toContain('decision');
  });

  it('an unreadable Odoo table does not take the page down: the count is absent (the banner has no number) and the server log says why', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const loaded = await loadProfileEdit({ mode: 'new', configuration: 'Wrap Pack' }, undefined, () => { throw new Error('odoo table gone'); });
    try {
      if (loaded.state !== 'ok') throw new Error(`the add page must still load, got ${JSON.stringify(loaded)}`);
      expect(loaded.data).toMatchObject({ value: { configuration: 'Wrap Pack' }, fromOdoo: { configuration: 'Wrap Pack', products: null } });
      expect(logged).toHaveBeenCalledWith('[odoo-products] count failed:', expect.objectContaining({ message: 'odoo table gone' }));
    } finally {
      logged.mockRestore();
    }
  });

  it('without a configuration nothing about it is in the data (the add page as before)', async () => {
    const loaded = await loadProfileEdit({ mode: 'new', from: 'bouquet' });
    if (loaded.state !== 'ok') throw new Error('not ok');
    expect(loaded.data).not.toHaveProperty('baseline');
    expect(loaded.data).not.toHaveProperty('fromOdoo');
  });
});

describe('the add page with ?configuration=', () => {
  it('the box holds the value, the banner says where it came from and how many products, a blank page has no copy banner; axe 0', async () => {
    loadOdooProducts('Giant Card', 4);
    const view = renderPageUi(h('div', null, await add({ configuration: 'Giant Card' })));
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('Giant Card');
    expect(screen.getByText('Hồ sơ mới cho giá trị Odoo')).toBeTruthy();
    expect(document.body.textContent).toContain('Cấu hình \'Giant Card\' có 4 sản phẩm trong file Odoo đang nạp.');
    expect(screen.queryByText(/Đang nhân bản/)).toBeNull();
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('with a copy: both banners; with no Odoo file loaded the banner does not invent a count', async () => {
    renderPageUi(h('div', null, await add({ from: 'bouquet', configuration: 'Giant Card' })));
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('Giant Card');
    expect(screen.getByText(/^Đang nhân bản từ Bouquet\./)).toBeTruthy();
    expect(screen.getByText('Hồ sơ mới cho giá trị Odoo')).toBeTruthy();
    expect(document.body.textContent).toContain('lấy từ giá trị Odoo');
    expect(document.body.textContent).not.toContain('sản phẩm trong file Odoo');
    expect((screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement).disabled).toBe(false);
  }, 60_000);

  it('a configuration that already has a profile: the form says the code is taken and offers that profile', async () => {
    renderPageUi(h('div', null, await add({ configuration: 'Bouquet' })));
    expect(await screen.findByText(/Đã có hồ sơ dùng mã bouquet\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mở hồ sơ đó' }).getAttribute('href')).toContain('/rules/product-types/bouquet/edit');
  }, 60_000);

  it('too long or blank: ignored, the page is the blank add page with no Odoo banner', async () => {
    renderPageUi(h('div', null, await add({ configuration: 'x'.repeat(MAX_CONFIGURATION_PARAM + 1) })));
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('');
    expect(screen.queryByText('Hồ sơ mới cho giá trị Odoo')).toBeNull();
  }, 60_000);
});
