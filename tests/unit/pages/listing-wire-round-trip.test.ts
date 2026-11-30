// W2 page payload: the listing reaches the browser in a compact form (lib/ui/listing-wire.ts) — default row fields left
// out, label / area derived from the item, every rule text once, thumbnails derived from the images, scoped rows as
// item names. Decoding must give back exactly the product views the read model built.
import { describe, expect, it } from 'vitest';
import { decodeListing, encodeListing } from '@/lib/ui/listing-wire';
import { thumb } from '@/lib/views/items';
import type { ProductView } from '@/lib/views/types';
import { goldenProducts } from './fixtures';

const wire = (products: ProductView[]) => JSON.parse(JSON.stringify(encodeListing(products))) as ReturnType<typeof encodeListing>;
const realistic = (products: ProductView[]) => products.map((p) => ({ ...p, thumbs: p.images.map((u) => thumb(u)), shown_rows: undefined }));

describe('listing wire format', () => {
  it('round-trips the golden products exactly (rows, reviews, flags, thumbs)', () => {
    const products = realistic(goldenProducts(30));
    products[0]!.rows[0] = { ...products[0]!.rows[0]!, review_status: 'NEEDS_FIX', note: 'ask Vi', status_at_review: 'FAIL', changed_since_review: true,
      rule_wrong: true, fixed_but_failing: true, review_updated_at: '2026-11-20T10:00:00', basis: ['x'], detail: { peer_group: 'g' }, detail_deferred: true };
    expect(decodeListing(wire(products))).toEqual(JSON.parse(JSON.stringify(products)));
  });

  it('keeps scoped rows as the same row objects, and values that differ from the derived ones', () => {
    const [p] = realistic(goldenProducts(1));
    const odd: ProductView = { ...p!, thumbs: ['https://elsewhere/x.jpg'], rows: p!.rows.map((r, i) => (i === 0 ? { ...r, label: 'Custom', area: 'name' } : r)) };
    odd.shown_rows = [odd.rows[2]!, odd.rows[0]!].sort((a, b) => odd.rows.indexOf(a) - odd.rows.indexOf(b));
    const [back] = decodeListing(wire([odd]));
    expect(back).toEqual(JSON.parse(JSON.stringify(odd)));
    expect(back!.shown_rows![0]).toBe(back!.rows[0]);
  });

  it('sends the check time once per product; rows that differ (another time, never checked) keep their own', () => {
    const [p] = realistic(goldenProducts(1));
    const rows = p!.rows.map((r, i) => ({ ...r, checked_at: i === 1 ? '2026-11-01T08:00:00' : i === 2 ? null : '2026-11-20T10:00:00' }));
    const w = wire([{ ...p!, rows }]);
    expect(w.products[0]!.rows_checked_at).toBe('2026-11-20T10:00:00');
    expect(w.products[0]!.rows.filter((r) => 'checked_at' in r).map((r) => r.checked_at)).toEqual(['2026-11-01T08:00:00', null]);
    expect(decodeListing(w)[0]!.rows.map((r) => r.checked_at)).toEqual(rows.map((r) => r.checked_at));
  });

  it('sends each rule text once and is much smaller than the views', () => {
    const products = realistic(goldenProducts(100));
    const w = encodeListing(products);
    expect(new Set(w.rule_texts).size).toBe(w.rule_texts.length);
    expect(JSON.stringify(w).length).toBeLessThan(JSON.stringify(products).length * 0.6);
  });
});
