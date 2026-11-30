import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, filtersToQuery, parseListingFilters } from '@/components/features/listing/listing-filters';
import { flattenListing, isQuietStatus, partitionSelection, rowsOf } from '@/components/features/listing/listing-rows';
import { goldenProducts } from './fixtures';

const none = new Set<string>();

describe('flattenListing', () => {
  const products = goldenProducts(12);

  it('gives every product a header row, then its check rows in order, with all rows when not collapsed', () => {
    const rows = flattenListing(products, { collapse: false, expanded: none, hidden: none });
    expect(rows.filter((r) => r.kind === 'product').map((r) => r.product.handle)).toEqual(products.map((p) => p.handle));
    expect(rows.filter((r) => r.kind === 'check')).toHaveLength(products.reduce((n, p) => n + rowsOf(p).length, 0));
    expect(rows.some((r) => r.kind === 'summary')).toBe(false);
    expect(rows[0]!.kind).toBe('product');
    expect(rows[1]).toMatchObject({ kind: 'check', row: { item: rowsOf(products[0]!)[0]!.item } });
  });

  it('folds PASS and SKIPPED rows into one summary row per product and keeps the problems', () => {
    const rows = flattenListing(products, { collapse: true, expanded: none, hidden: none });
    for (const p of products) {
      const quiet = rowsOf(p).filter((r) => isQuietStatus(r.status)).length;
      const mine = rows.filter((r) => r.product.handle === p.handle);
      const summary = mine.filter((r) => r.kind === 'summary');
      expect(summary).toHaveLength(quiet > 0 ? 1 : 0);
      if (summary[0]?.kind === 'summary') expect(summary[0].count).toBe(quiet);
      const checks = mine.filter((r) => r.kind === 'check');
      expect(checks).toHaveLength(rowsOf(p).length - quiet);
      expect(checks.every((r) => r.kind === 'check' && !isQuietStatus(r.row.status))).toBe(true);
    }
  });

  it('shows the folded rows of an expanded product only, and the summary row says it is open', () => {
    const open = products[0]!.handle;
    const rows = flattenListing(products, { collapse: true, expanded: new Set([open]), hidden: none });
    expect(rows.filter((r) => r.kind === 'check' && r.product.handle === open)).toHaveLength(rowsOf(products[0]!).length);
    expect(rows.find((r) => r.kind === 'summary' && r.product.handle === open)).toMatchObject({ expanded: true });
    const other = rows.filter((r) => r.kind === 'check' && r.product.handle === products[1]!.handle).length;
    expect(other).toBeLessThan(rowsOf(products[1]!).length);
  });

  it('leaves out products hidden after Done', () => {
    const rows = flattenListing(products, { collapse: true, expanded: none, hidden: new Set([products[2]!.handle]) });
    expect(rows.some((r) => r.product.handle === products[2]!.handle)).toBe(false);
  });

  it('uses unique, stable row ids (selection and measured heights depend on them)', () => {
    const rows = flattenListing(goldenProducts(250), { collapse: false, expanded: none, hidden: none });
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(flattenListing(products, { collapse: true, expanded: none, hidden: none }).map((r) => r.id)).toEqual(
      flattenListing(products, { collapse: true, expanded: none, hidden: none }).map((r) => r.id),
    );
  });

  it('splits a selection into check rows and product rows and ignores summary rows', () => {
    const rows = flattenListing(products, { collapse: true, expanded: none, hidden: none });
    const summary = rows.find((r) => r.kind === 'summary')!;
    const check = rows.find((r) => r.kind === 'check')!;
    const product = rows.find((r) => r.kind === 'product')!;
    const picked = partitionSelection([summary.id, check.id, product.id, 'gone'], rows);
    expect(picked.checks.map((r) => r.id)).toEqual([check.id]);
    expect(picked.products.map((r) => r.id)).toEqual([product.id]);
  });
});

describe('listing filters in the URL', () => {
  it('parses a full query', () => {
    const f = parseListingFilters({ issues: '1', area: 'price', item: 'price', status: 'FAIL', review: 'blank', q: ' moose ', config: 'Plushpop Card', show_done: '1', listing: 'grid_only', page: '3' });
    expect(f).toEqual({ issues: true, area: 'price', item: 'price', status: 'FAIL', review: 'blank', q: 'moose', config: 'Plushpop Card', show_done: true, listing: 'grid_only', page: 3 });
  });

  it('falls back to the defaults for missing, unknown or invalid values instead of failing the page', () => {
    expect(parseListingFilters({})).toEqual(DEFAULT_FILTERS);
    expect(parseListingFilters({ area: 'nope', item: 'x', status: 'OK', review: 'MAYBE', listing: 'both', page: '-4', issues: 'yes' })).toEqual(DEFAULT_FILTERS);
    expect(parseListingFilters({ page: 'abc' }).page).toBe(1);
  });

  it('takes the last value of a repeated key (Python qp.get)', () => {
    expect(parseListingFilters({ status: ['MANUAL', 'FAIL'] }).status).toBe('FAIL');
  });

  it('writes a query that parses back to the same filters, leaving defaults out', () => {
    const f = parseListingFilters({ issues: '1', status: 'FAIL', q: 'a b', page: '2' });
    const query = filtersToQuery(f);
    expect(query).toBe('issues=1&status=FAIL&q=a+b&page=2');
    expect(parseListingFilters(Object.fromEntries(new URLSearchParams(query)))).toEqual(f);
    expect(filtersToQuery(f, { page: 1 })).toBe('issues=1&status=FAIL&q=a+b');
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe('');
  });
});
