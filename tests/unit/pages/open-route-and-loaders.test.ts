import { describe, expect, it } from 'vitest';
import { GET as open } from '@/app/(pages)/open/route';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { loadMismatches, parseGroup } from '@/components/features/mismatches/load-mismatches';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { loadSeason, loadSeasonPanel } from '@/components/features/season/load-season';
import { failed, guarded, READ_MODEL_PENDING } from '@/components/features/shared/load-result';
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

describe('loaders of pass A', () => {
  it('read-model pages say "unavailable" with the reason instead of returning empty data', async () => {
    for (const result of [
      await loadDashboard({ showAll: false }), await loadCollection('xmas', DEFAULT_FILTERS), await loadProduct('moose'),
      await loadSeason('christmas', DEFAULT_FILTERS), await loadSeasonPanel(), await loadMismatches(),
    ]) {
      expect(result).toEqual({ state: 'unavailable', reason: READ_MODEL_PENDING });
    }
  });

  it('a malformed handle is not_found before any read', async () => {
    expect(await loadCollection('a/b', DEFAULT_FILTERS)).toEqual({ state: 'not_found' });
    expect(await loadProduct('has space')).toEqual({ state: 'not_found' });
    expect(await loadProduct('')).toEqual({ state: 'not_found' });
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
