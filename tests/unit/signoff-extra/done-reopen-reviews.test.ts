// lib/signoff on a real (migrated) database: Done by product key, re-open with diff, reviews with the "leave
// unchanged" sentinel, rule_wrong, and the image-check staleness fingerprint.
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import type { ProductRecord } from '@/lib/domain/product';
import { activeDoneKeys, isDone, markDone, setSignoffNote, signoffMap, undoDone } from '@/lib/signoff/done';
import { contentFingerprint, imageNeedsCheck, isImageStale, storedImageResult } from '@/lib/signoff/image-staleness';
import { productKeyOfHandle, productKeysByHandle } from '@/lib/signoff/product-key';
import { reopenChanged, reopenIfChanged } from '@/lib/signoff/reopen';
import { InvalidReviewStatusError, reviewMap, setReview } from '@/lib/signoff/reviews';
import { UntypedOdooNumberError } from '@/lib/signoff/snapshot';
import { insertOdoo } from '../../helpers/builders';
import { exec, one, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));

const product = (over: Partial<ProductRecord> = {}): ProductRecord => ({
  handle: 'moose', sku: 'LP16002', shopify_id: null, title: 'Christmas Moose Plushpop Card', price: 30, compare_at_price: null,
  available: true, variant_count: 1, product_type: null, tags: [], description_html: null, description_text: 'A card',
  cover_text: 'Merry', inside_text: 'Blank', image_urls: ['https://cdn/x/m1.jpg'], shopify_updated_at: null, json_fetched_at: null,
  last_seen_at: null, flash_sale: false, flash_sale_metafield: null, metafields: {}, personalize: null, html_fetched_at: null,
  html_error: null, odoo: { sku: 'LP16002', product_configuration: 'Plushpop Card', retail_price: 30, original_msrp: 19 }, ...over,
});

function seed(): DbHandle {
  const db = openMemoryDb();
  exec(db, "INSERT INTO products(handle, sku, title, price) VALUES('moose','LP16002','Moose',30), ('nosku',NULL,'No SKU',13)");
  insertOdoo(db, 'LP16002', 'Plushpop Card', null, 1, { sku: 'LP16002', product_configuration: 'Plushpop Card', retail_price: 30, original_msrp: 19 }, ['retail_price']);
  return db;
}

describe('Done sign-off', () => {
  it('marks done under the product key, is idempotent, and undo / note work', () => {
    h = seed();
    markDone(h, product(), 'checked with Vi');
    markDone(h, product(), 'checked with Vi');
    expect(isDone(h, 'LP16002')).toBe(true);
    expect(activeDoneKeys(h.db)).toEqual(new Set(['LP16002']));
    const so = signoffMap(h)['LP16002']!;
    expect(so).toMatchObject({ note: 'checked with Vi', active: true, reopen_diff: [], reopened_at: null });
    expect(so.snapshot).toContain('"retail_price": 30.0'); // Odoo float typed from data_types
    expect(so.snapshot).toContain('"price": 30.0'); // REAL column
    expect(setSignoffNote(h, 'LP16002', '')).toBe(true);
    expect(signoffMap(h, ['LP16002'])['LP16002']!.note).toBeNull();
    expect(setSignoffNote(h, 'nope', 'x')).toBe(false);
    expect(signoffMap(h, [])).toEqual({});
    undoDone(h, 'LP16002');
    expect(isDone(h, 'LP16002')).toBe(false);
  });

  it('keys a product without SKU by its handle', () => {
    h = seed();
    markDone(h, product({ handle: 'nosku', sku: null, odoo: null }));
    expect(isDone(h, 'nosku')).toBe(true);
    expect(productKeyOfHandle(h.db, 'nosku')).toBe('nosku');
    expect(productKeyOfHandle(h.db, 'moose')).toBe('LP16002');
    expect(productKeyOfHandle(h.db, 'ghost')).toBeNull();
    expect(productKeysByHandle(h.db).get('moose')).toBe('LP16002');
  });

  it('refuses to fingerprint an Odoo number whose Python type was never recorded', () => {
    h = seed();
    exec(h, "UPDATE odoo_products SET data_types='{}' WHERE sku='LP16002'");
    expect(() => markDone(h, product())).toThrow(UntypedOdooNumberError);
    expect(isDone(h, 'LP16002')).toBe(false);
  });
});

describe('re-open on change', () => {
  it('keeps an unchanged product done and re-opens a changed one with the Python diff text', () => {
    h = seed();
    markDone(h, product());
    expect(reopenChanged(h, [product()])).toEqual([]);
    const changed = product({ price: 24, image_urls: ['https://cdn/x/new.jpg'], odoo: { ...product().odoo!, recipient: 'Any mom' } });
    expect(reopenIfChanged(h, changed)).toEqual(['price $30 → $24', '1 image replaced', 'Odoo recipient: – → Any mom']);
    expect(isDone(h, 'LP16002')).toBe(false);
    const so = signoffMap(h)['LP16002']!;
    expect(so.reopen_diff).toEqual(['price $30 → $24', '1 image replaced', 'Odoo recipient: – → Any mom']);
    expect(so.done_at).toBeTruthy();
    expect(reopenChanged(h, [changed])).toEqual([]); // already re-opened: not touched again
    markDone(h, changed); // done again clears the re-open
    expect(signoffMap(h)['LP16002']).toMatchObject({ active: true, reopened_at: null, reopen_diff: [] });
  });

  it('prints an Odoo float change like Python str(): 30.0 → 32.5', () => {
    h = seed();
    markDone(h, product());
    expect(reopenIfChanged(h, product({ odoo: { ...product().odoo!, retail_price: 32.5 } }))).toEqual(['Odoo retail_price: 30.0 → 32.5']);
  });
});

describe('reviews', () => {
  it('leaves omitted fields, clears with null, deletes the empty row and validates the status', () => {
    h = seed();
    setReview(h, 'LP16002', 'price', { reviewStatus: 'NEEDS_FIX', autoStatus: 'FAIL' });
    setReview(h, 'LP16002', 'price', { note: 'ask Vi' });
    expect(reviewMap(h, 'LP16002').price).toMatchObject({ review_status: 'NEEDS_FIX', note: 'ask Vi', status_at_review: 'FAIL', rule_wrong: false });
    setReview(h, 'LP16002', 'price', { reviewStatus: 'FIXED' }); // status changes: status_at_review follows (None)
    expect(reviewMap(h, 'LP16002').price!.status_at_review).toBeNull();
    expect(() => setReview(h, 'LP16002', 'price', { reviewStatus: 'MAYBE' })).toThrow(InvalidReviewStatusError);
    expect(reviewMap(h, 'LP16002').price!.review_status).toBe('FIXED');
    setReview(h, 'LP16002', 'price', { reviewStatus: '', note: null });
    expect(one(h, "SELECT COUNT(*) n FROM reviews WHERE product_key='LP16002'")!.n).toBe(0);
  });

  it('keeps a row flagged "rule wrong" even without status and note', () => {
    h = seed();
    expect(setReview(h, 'LP16002', 'name_spelling', { ruleWrong: true })).toEqual({ review_status: null, note: null, rule_wrong: true });
    setReview(h, 'LP16002', 'name_spelling', { note: 'x' });
    setReview(h, 'LP16002', 'name_spelling', { note: '' });
    expect(reviewMap(h, 'LP16002').name_spelling!.rule_wrong).toBe(true);
    setReview(h, 'LP16002', 'name_spelling', { ruleWrong: false });
    expect(reviewMap(h, 'LP16002')).toEqual({});
  });
});

describe('image check staleness', () => {
  it('reads the stored result, defaults checked_at and compares the content fingerprint', () => {
    h = seed();
    const p = product();
    const fp = contentFingerprint(p);
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(imageNeedsCheck(h.db, p)).toBe(true);
    exec(h, "INSERT INTO image_checks(handle, result, checked_at) VALUES('moose', ?, '2026-11-20T10:00:00')", JSON.stringify({ status: 'PASS', fingerprint: fp }));
    const res = storedImageResult(h.db, 'moose')!;
    expect(res.checked_at).toBe('2026-11-20T10:00:00');
    expect(imageNeedsCheck(h.db, p)).toBe(false);
    expect(isImageStale(res, { ...p, title: 'Other' })).toBe(true);
    expect(isImageStale({ status: 'PASS' }, p)).toBe(false); // no fingerprint: never stale
  });
});
