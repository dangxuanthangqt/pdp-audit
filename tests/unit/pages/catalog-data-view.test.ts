// "Catalog lovepop.com đã đọc": the list loader reads the stored catalog products, and the URL filters narrow it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogTypes, filterCatalogRows, parseCatalogDataFilters } from '@/components/features/catalog-data/catalog-data-filters';
import { loadCatalogData, type CatalogRow } from '@/components/features/catalog-data/load-catalog-data';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { setMeta } from '@/lib/scan/meta';
import { exec } from '../../helpers/memory-db';

let dataDir = '';
const env = { ...process.env };

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-catalog-data-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...env };
});

const insert = (handle: string, title: string, sku: string | null, price: number, available: number, type: string | null) =>
  exec(getDbHandle(), 'INSERT INTO products(handle, sku, title, price, available, product_type, last_seen_at) VALUES(?,?,?,?,?,?,?)',
    handle, sku, title, price, available, type, '2026-11-12T09:00:00');

describe('loadCatalogData', () => {
  it('is an empty list, not an error, before the catalog was read', async () => {
    expect(await loadCatalogData()).toMatchObject({ state: 'ok', data: { refreshed_at: null, rows: [] } });
  });

  it('lists the stored products by title, ignoring case, with when the catalog was read', async () => {
    insert('tree', 'tree Pop-Up', 'LP3', 13, 1, 'Card');
    insert('penguin', 'Holiday Penguin', 'LP1', 19, 0, null);
    setMeta(getDbHandle().db, 'catalog_refreshed_at', '2026-11-12T09:00:00');
    const r = await loadCatalogData();
    if (r.state !== 'ok') throw new Error('not ok');
    expect(r.data.refreshed_at).toBe('2026-11-12T09:00:00');
    expect(r.data.rows.map((x) => x.handle)).toEqual(['penguin', 'tree']);
    expect(r.data.rows[0]).toEqual({ handle: 'penguin', title: 'Holiday Penguin', sku: 'LP1', price: 19, available: false, product_type: null, last_seen_at: '2026-11-12T09:00:00' });
  });
});

describe('catalog data filters', () => {
  const row = (handle: string, title: string | null, sku: string | null, available: boolean | null, type: string | null): CatalogRow =>
    ({ handle, title, sku, price: null, available, product_type: type, last_seen_at: null });
  const rows = [
    row('holiday-penguin', 'Holiday Penguin', 'LP1', true, 'Card'),
    row('tree', 'Tree Pop-Up', 'LP2', false, 'Card'),
    row('gift-box', null, null, null, 'Box'),
  ];
  const f = (sp: Record<string, string>) => filterCatalogRows(rows, parseCatalogDataFilters(sp)).map((r) => r.handle);

  it('searches title, SKU or handle ignoring case, filters by type and by in stock', () => {
    expect(f({})).toEqual(['holiday-penguin', 'tree', 'gift-box']);
    expect(f({ q: 'PENGUIN' })).toEqual(['holiday-penguin']);
    expect(f({ q: 'lp2' })).toEqual(['tree']);
    expect(f({ q: 'gift-box' })).toEqual(['gift-box']);
    expect(f({ type: 'Card' })).toEqual(['holiday-penguin', 'tree']);
    expect(f({ available: '1' })).toEqual(['holiday-penguin']);
  });

  it('lists each product type once, sorted', () => {
    expect(catalogTypes(rows)).toEqual(['Box', 'Card']);
  });
});
