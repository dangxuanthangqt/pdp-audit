// "Dữ liệu Odoo đã nạp": the list and detail loaders read the products of the last Odoo load, and the URL filters narrow the list.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { filterOdooRows, odooConfigurations, parseOdooDataFilters } from '@/components/features/odoo-data/odoo-data-filters';
import { loadOdooData, loadOdooPreview, loadOdooProduct } from '@/components/features/odoo-data/load-odoo-data';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { setMeta } from '@/lib/scan/meta';
import { insertOdoo } from '../../helpers/builders';

let dataDir = '';
const env = { ...process.env };

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-odoo-data-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...env };
});

function seed(): void {
  const h = getDbHandle();
  insertOdoo(h, 'LP1', 'Plushpop Card', 'Removable Plushpop Card', 1,
    { sku: 'LP1', front_end_name: 'Holiday Penguin', retail_price: 19, shopify_status: 'active', launch_date: '2026-01-05', description_html: '<p>Hi</p>', components: [{ sku: 'LP1-A', qty: 2 }] });
  insertOdoo(h, 'LP2', 'Lovepop Card', null, 0, { sku: 'LP2', front_end_name: 'Tree Pop-Up', retail_price: 13.5 }, ['retail_price']);
  setMeta(h.db, 'odoo_source', 'odoo-export.xlsx');
  setMeta(h.db, 'odoo_source_date', '2026-11-12T10:00:00');
  setMeta(h.db, 'odoo_loaded_at', '2026-11-12T10:05:00');
  setMeta(h.db, 'odoo_warnings', JSON.stringify(['2 rows have no SKU']));
}

describe('loadOdooData', () => {
  it('is an empty list, not an error, before any Odoo file was loaded', async () => {
    expect(await loadOdooData()).toMatchObject({ state: 'ok', data: { rows: [], source: { name: null, warnings: [] } } });
  });

  it('lists the loaded products in file order with the file they came from', async () => {
    seed();
    const r = await loadOdooData();
    if (r.state !== 'ok') throw new Error('not ok');
    expect(r.data.source).toEqual({ name: 'odoo-export.xlsx', date: '2026-11-12T10:00:00', loaded_at: '2026-11-12T10:05:00', warnings: ['2 rows have no SKU'] });
    expect(r.data.rows).toEqual([
      { sku: 'LP1', name: 'Holiday Penguin', configuration: 'Plushpop Card', product_type: 'Removable Plushpop Card', active_online: true, retail_price: 19, shopify_status: 'active', launch_date: '2026-01-05' },
      { sku: 'LP2', name: 'Tree Pop-Up', configuration: 'Lovepop Card', product_type: null, active_online: false, retail_price: 13.5, shopify_status: null, launch_date: null },
    ]);
  });
});

describe('loadOdooPreview', () => {
  it('counts every product and the active online ones but returns only the first rows, in file order', async () => {
    seed();
    const r = await loadOdooPreview(1);
    if (r.state !== 'ok') throw new Error('not ok');
    expect(r.data).toMatchObject({ total: 2, active_online: 1, source: { name: 'odoo-export.xlsx' } });
    expect(r.data.rows.map((x) => x.sku)).toEqual(['LP1']);
  });

  it('is zero products, not an error, before any load', async () => {
    expect(await loadOdooPreview(8)).toMatchObject({ state: 'ok', data: { total: 0, active_online: 0, rows: [] } });
  });
});

describe('loadOdooProduct', () => {
  it('returns every field (mapped columns first, in column order) and the bundle components apart', async () => {
    seed();
    const r = await loadOdooProduct('LP1');
    if (r.state !== 'ok') throw new Error('not ok');
    expect(r.data.title).toBe('Holiday Penguin');
    expect(r.data.fields.map((f) => f.key)).toEqual(['sku', 'shopify_status', 'front_end_name', 'retail_price', 'launch_date', 'description_html']);
    expect(r.data.fields.find((f) => f.key === 'description_html')?.value).toBe('<p>Hi</p>');
    expect(r.data.components).toEqual([{ sku: 'LP1-A', qty: 2 }]);
  });

  it('is not_found for a SKU that was not loaded', async () => {
    seed();
    expect(await loadOdooProduct('NOPE')).toEqual({ state: 'not_found' });
  });
});

describe('odoo data filters', () => {
  const rows = [
    { sku: 'LP1', name: 'Holiday Penguin', configuration: 'Plushpop Card', product_type: null, active_online: true, retail_price: null, shopify_status: null, launch_date: null },
    { sku: 'LP2', name: 'Tree Pop-Up', configuration: 'Lovepop Card', product_type: null, active_online: false, retail_price: null, shopify_status: null, launch_date: null },
    { sku: 'XX9', name: null, configuration: null, product_type: null, active_online: true, retail_price: null, shopify_status: null, launch_date: null },
  ];

  it('searches SKU or name ignoring case, filters by configuration and by active online', () => {
    const f = (sp: Record<string, string>) => filterOdooRows(rows, parseOdooDataFilters(sp)).map((r) => r.sku);
    expect(f({})).toEqual(['LP1', 'LP2', 'XX9']);
    expect(f({ q: 'penguin' })).toEqual(['LP1']);
    expect(f({ q: 'lp' })).toEqual(['LP1', 'LP2']);
    expect(f({ config: 'Lovepop Card' })).toEqual(['LP2']);
    expect(f({ active: '1' })).toEqual(['LP1', 'XX9']);
    expect(f({ active: '1', q: 'xx' })).toEqual(['XX9']);
  });

  it('lists each configuration once, sorted, leaving out rows without one', () => {
    expect(odooConfigurations(rows)).toEqual(['Lovepop Card', 'Plushpop Card']);
  });
});
