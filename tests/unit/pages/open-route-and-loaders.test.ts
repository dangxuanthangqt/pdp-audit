import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb } from '@/lib/db/client';
import { GET as open } from '@/app/(pages)/open/route';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { loadMismatches, parseGroup } from '@/components/features/mismatches/load-mismatches';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { loadSeason, loadSeasonPanel } from '@/components/features/season/load-season';
import { failed, guarded } from '@/components/features/shared/load-result';
import { DEFAULT_FILTERS } from '@/components/features/listing/listing-filters';
import { parseCollectionFilters, filterCollections } from '@/components/features/collections/collections-filters';
import { dashboard, goldenProducts } from './fixtures';

const get = (query: string) => open(new Request(`http://127.0.0.1:3000/open${query}`));

describe('GET /open (Python /open)', () => {
  it('redirects a handle and a full collection URL to /collections/<handle> with 303', () => {
    for (const ref of ['xmas', 'https://www.lovepop.com/collections/xmas', 'https://www.lovepop.com/collections/xmas?page=2', '/collections/xmas']) {
      const res = get(`?ref=${encodeURIComponent(ref)}`);
      expect(res.status).toBe(303);
      expect(res.headers.get('location')).toBe('/collections/xmas');
    }
  });

  it('goes back to the Dashboard for an empty or invalid reference instead of failing', () => {
    for (const query of ['', '?ref=', '?ref=%20%20', '?ref=a%2Fb%20c', '?ref=https%3A%2F%2Fwww.lovepop.com%2Fproducts%2Fx']) {
      const res = get(query);
      expect(res.status).toBe(303);
      expect(res.headers.get('location')).toBe('/');
    }
  });

  it('never builds a redirect from unsafe input (no protocol-relative or encoded traversal)', () => {
    expect(get('?ref=%2F%2Fevil.example').headers.get('location')).toBe('/');
    expect(get('?ref=..%2F..%2Fetc').headers.get('location')).toBe('/');
  });
});

describe('loaders on the real read models (empty database)', () => {
  let dataDir = '';
  const saved = { ...process.env };
  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-loaders-'));
    process.env.PDP_DATA_DIR = dataDir;
    process.env.PDP_HOLIDAYS_OFFLINE = '1'; // calendar rules only, no network
  });
  afterEach(() => {
    closeDb();
    fs.rmSync(dataDir, { recursive: true, force: true });
    process.env = { ...saved };
  });

  it('the dashboard is a valid, empty view (no scanned collection yet), season panel included', async () => {
    const r = await loadDashboard({ showAll: false });
    if (r.state !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(r)}`);
    expect(r.data.tiles).toMatchObject({ audited: 0, fail: 0, manual: 0, no_reference: 0, done: 0 });
    expect(r.data.collections).toEqual([]);
    expect(r.data.seasons.lookahead).toBe(90);
    expect(await loadSeasonPanel()).toMatchObject({ state: 'ok', data: { lookahead: 90 } });
  });

  it('a collection never scanned is an ok view with scanned false; a malformed handle is not_found', async () => {
    const r = await loadCollection('never-scanned', DEFAULT_FILTERS);
    expect(r).toMatchObject({ state: 'ok', data: { scanned: false, handle: 'never-scanned', total: 0, products: [] } });
    expect(await loadCollection('a/b', DEFAULT_FILTERS)).toEqual({ state: 'not_found' });
  });

  it('an unknown product is not_found, a malformed handle too', async () => {
    expect(await loadProduct('no-such-product')).toEqual({ state: 'not_found' });
    expect(await loadProduct('has space')).toEqual({ state: 'not_found' });
    expect(await loadProduct('')).toEqual({ state: 'not_found' });
  });

  it('a season slug of config/seasons.yaml is a view, an unknown slug is not_found', async () => {
    expect(await loadSeason('christmas', DEFAULT_FILTERS)).toMatchObject({ state: 'ok', data: { kind: 'season', title: 'Christmas', slug: 'christmas' } });
    expect(await loadSeason('no-such-day', DEFAULT_FILTERS)).toEqual({ state: 'not_found' });
  });

  it('mismatches always give the four groups', async () => {
    const r = await loadMismatches();
    if (r.state !== 'ok') throw new Error('expected ok');
    expect(r.data.map((g) => g.kind)).toEqual(['grid_only', 'shopify_only', 'not_in_odoo', 'duplicate_title']);
  });

  it('a loader that throws becomes an error state with the message', async () => {
    expect(await guarded(() => { throw new Error('boom'); })).toEqual({ state: 'error', message: 'boom' });
    expect(failed('text')).toEqual({ state: 'error', message: 'Lỗi không xác định' });
  });
});

describe('collections filters', () => {
  const rows = dashboard(goldenProducts(5)).collections;

  it('reads q, scanned and all from the URL', () => {
    expect(parseCollectionFilters({ q: ' Holiday ', scanned: '1', all: '1' })).toEqual({ q: 'Holiday', scannedOnly: true, showAll: true });
    expect(parseCollectionFilters({})).toEqual({ q: '', scannedOnly: false, showAll: false });
  });

  it('filters by title or handle (case-insensitive) and by scanned', () => {
    expect(filterCollections(rows, { q: 'never', scannedOnly: false, showAll: false }).map((c) => c.handle)).toEqual(['never-scanned']);
    expect(filterCollections(rows, { q: 'HOLIDAY-CARD', scannedOnly: false, showAll: false }).map((c) => c.handle)).toEqual(['holiday-card-packs']);
    expect(filterCollections(rows, { q: '', scannedOnly: true, showAll: false }).map((c) => c.handle)).toEqual(['holiday-card-packs']);
  });

  it('the group filter of /mismatches accepts only the four kinds', () => {
    expect(parseGroup('grid_only')).toBe('grid_only');
    expect(parseGroup(['duplicate_title', 'x'])).toBe('duplicate_title');
    expect(parseGroup('only_in_odoo')).toBeNull();
    expect(parseGroup(undefined)).toBeNull();
  });
});
