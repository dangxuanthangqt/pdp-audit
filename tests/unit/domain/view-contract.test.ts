import { describe, expect, it } from 'vitest';
import { CollectionView, Filters, ProductRow, SeasonPanel, VIEW_CONTRACT_VERSION } from '@/lib/views/types';

const row = {
  item: 'price', label: 'Price', area: 'price', status: 'FAIL', reason: 'Expected $19, site shows $30', site_value: '$30',
  rule_text: 'Plushpop Card · standard · non-license = $19', basis: ['License: none (Odoo x_taxonomy_license)'],
  detail: {}, checked_at: '2026-11-12T10:00:00', review_status: 'NEEDS_FIX', note: 'ask Vi', status_at_review: 'FAIL',
  changed_since_review: false, rule_wrong: false, fixed_but_failing: false, review_updated_at: '2026-11-12T10:05:00',
};

describe('read-model contract (lib/views/types.ts)', () => {
  it('is versioned', () => expect(VIEW_CONTRACT_VERSION).toBe(1));

  it('accepts a product row shaped like views.product_rows', () => {
    expect(ProductRow.parse(row)).toEqual(row);
    expect(ProductRow.safeParse({ ...row, review_status: '' }).success).toBe(true);
  });

  it('rejects unknown statuses, items and review states', () => {
    expect(ProductRow.safeParse({ ...row, status: 'OK' }).success).toBe(false);
    expect(ProductRow.safeParse({ ...row, item: 'nope' }).success).toBe(false);
    expect(ProductRow.safeParse({ ...row, review_status: 'MAYBE' }).success).toBe(false);
  });

  it('accepts the default Filters', () => {
    const f = { issues: false, area: '', item: '', status: '', review: '', q: '', config: '', show_done: false, listing: '', page: 1 };
    expect(Filters.parse(f)).toEqual(f);
    expect(Filters.safeParse({ ...f, page: 0 }).success).toBe(false);
  });

  it('accepts an empty collection view and season panel', () => {
    const v = {
      total: 0, done: 0, with_issues: 0, shown_count: 0, products: [], page: 1, pages: 1, configs: [], all_pass_keys: [],
      grid_only: 0, shopify_only: 0, kind: 'collection', base_url: '/collections/never-scanned', handle: 'never-scanned',
      title: 'never-scanned', url: 'https://www.lovepop.com/collections/never-scanned', scanned: false, last_scanned_at: null,
      constructor_id: null, grid_count: null, shopify_count: null, grid_error: null, children: [], children_source: null,
    };
    expect(CollectionView.parse(v)).toEqual(v);
    const panel = { rows: [], undated: ['Passover'], lookahead: 90, fetched_at: null, errors: [], web_sources: [] };
    expect(SeasonPanel.parse(panel)).toEqual(panel);
  });
});
