// lib/views read models beyond the ported test_web cases: every DTO validates against lib/views/types.ts, the NEW
// row flags (rule_wrong, fixed_but_failing, review_updated_at), image row states, filters parsing, data status with
// rule errors, catalog age, missing references, mismatches and the re-opened list on the dashboard.
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { RuleFileError } from '@/lib/rules/load-rule-file';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { checkCollection } from '@/lib/scan/check-collection';
import { productRow } from '@/lib/scan/product-store';
import { RuleProvider } from '@/lib/season/holiday-providers';
import { markDone } from '@/lib/signoff/done';
import { contentFingerprint } from '@/lib/signoff/image-staleness';
import { reopenChanged } from '@/lib/signoff/reopen';
import { setReview } from '@/lib/signoff/reviews';
import { collectionView } from '@/lib/views/collection-view';
import { dashboard } from '@/lib/views/dashboard';
import { catalogAge, ruleStatus } from '@/lib/views/data-status';
import { DEFAULT_FILTERS, filtersFromQuery, filtersToQuery } from '@/lib/views/filters';
import { mismatches } from '@/lib/views/mismatches';
import { missingReferences } from '@/lib/views/missing-references';
import { productDetail } from '@/lib/views/product-detail';
import { productRows } from '@/lib/views/product-view';
import { seasonView } from '@/lib/views/season-view';
import { CollectionView, Dashboard, Filters, MismatchGroup, ProductDetail, SeasonView } from '@/lib/views/types';
import { insertOdoo, seedWeb } from '../../helpers/builders';
import { exec, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));
async function seeded(): Promise<DbHandle> {
  h = openMemoryDb();
  seedWeb(h);
  await checkCollection(h, 'xmas');
  return h;
}
const row = (handle: string, item: string) => productRows(h, productRow(h, handle)!, 'xmas').find((r) => r.item === item)!;

describe('DTO contract', () => {
  it('collection, season, product detail and dashboard views validate against lib/views/types.ts', async () => {
    await seeded();
    expect(() => CollectionView.parse(collectionView(h, 'xmas', DEFAULT_FILTERS))).not.toThrow();
    expect(CollectionView.parse(collectionView(h, 'never-scanned', DEFAULT_FILTERS))).toMatchObject({ scanned: false, total: 0, title: 'never-scanned' });
    const cfg = loadSeasonsConfig();
    expect(() => SeasonView.parse(seasonView(h, 'Christmas', DEFAULT_FILTERS, cfg))).not.toThrow();
    const detail = ProductDetail.parse(productDetail(h, 'moose'));
    expect(detail.collections).toEqual([{ handle: 'xmas', title: 'Christmas' }]);
    expect(detail.odoo).toMatchObject({ sku: 'LP16002' });
    expect(productDetail(h, 'ghost')).toBeNull();
    const d = Dashboard.parse(await dashboard(h, { providers: [new RuleProvider()], today: '2026-11-30' }));
    expect(d.reopened).toEqual([]);
    expect(MismatchGroup.array().parse(mismatches(h.db)).map((g) => g.kind)).toEqual(['grid_only', 'shopify_only', 'not_in_odoo', 'duplicate_title']);
  });
});

describe('product rows (NEW flags)', () => {
  it('rule_wrong and review_updated_at come from the review; "Fixed" still failing only after a later check', async () => {
    await seeded();
    exec(h, "UPDATE check_results SET checked_at='2026-11-20T10:00:00' WHERE handle='moose'");
    setReview(h, 'LP16002', 'price', { reviewStatus: 'FIXED', autoStatus: 'FAIL', ruleWrong: true });
    exec(h, "UPDATE reviews SET updated_at='2026-11-19T10:00:00' WHERE product_key='LP16002'");
    expect(row('moose', 'price')).toMatchObject({ status: 'FAIL', review_status: 'FIXED', rule_wrong: true, fixed_but_failing: true,
      review_updated_at: '2026-11-19T10:00:00', changed_since_review: false });
    exec(h, "UPDATE reviews SET updated_at='2026-11-21T10:00:00' WHERE product_key='LP16002'");
    expect(row('moose', 'price').fixed_but_failing).toBe(false); // not re-checked since the fix
  });

  it('image row: pending with the collection hint, verdict when fresh, pending again when the content changed, skipped config', async () => {
    await seeded();
    expect(row('moose', 'image_desc')).toMatchObject({ status: 'PENDING', reason: 'Not checked yet – ask Claude Code: /check-images xmas' });
    const fp = contentFingerprint(productRow(h, 'moose')!);
    exec(h, "INSERT INTO image_checks(handle, result, checked_at) VALUES('moose', ?, '2026-11-20T10:00:00')",
      JSON.stringify({ status: 'FAIL', summary: 'Wrong animal', fingerprint: fp, checks: { subject_match: { status: 'FAIL' }, junk: {} } }));
    const fresh = row('moose', 'image_desc');
    expect(fresh).toMatchObject({ status: 'FAIL', reason: 'Wrong animal', checked_at: '2026-11-20T10:00:00' });
    expect(fresh.detail.image_checks).toEqual([{ label: 'Subject', status: 'FAIL' }]);
    exec(h, "UPDATE products SET title='Renamed' WHERE handle='moose'");
    expect(row('moose', 'image_desc')).toMatchObject({ status: 'PENDING', detail: expect.objectContaining({ stale: true }),
      reason: 'Images or text changed since the image check on 2026-11-20 (was FAIL) – ask Claude Code: /check-images xmas' });
    exec(h, "UPDATE odoo_products SET data=json_set(data, '$.product_configuration', 'Subscription Pack') WHERE sku='LP16002'");
    expect(row('moose', 'image_desc')).toMatchObject({ status: 'SKIPPED', reason: "Skipped – configuration 'Subscription Pack' is not audited" });
  });
});

describe('filters', () => {
  it('takes the last of a repeated key, strips, clamps the page and validates', () => {
    const f = filtersFromQuery(new URLSearchParams('status=FAIL&status=MANUAL&q=%20lp1%20&page=99999999999&listing=grid_only'));
    expect(f).toMatchObject({ status: 'MANUAL', q: 'lp1', page: 1_000_000, listing: 'grid_only' });
    expect(Filters.parse(f)).toEqual(f);
    expect(filtersFromQuery({ page: '0', review: 'blank', item: ['price', 'nope'] })).toMatchObject({ page: 1, review: 'blank', item: '' });
    expect(filtersToQuery(DEFAULT_FILTERS, { issues: true, page: 2, q: 'a b' })).toBe('issues=1&q=a+b&page=2');
  });
});

describe('data status', () => {
  it('fills rules[].error from the rule loader, adds an invalid file outside the Python list', () => {
    const rules = ruleStatus({ ok: false, errors: [
      new RuleFileError('config/settings.yaml', ['old_sku_max: Invalid input: expected number']),
      new RuleFileError('config/seasons.yaml', ['occasions: Required']),
    ] });
    expect(rules.find((r) => r.name === 'settings.yaml')).toMatchObject({ error: 'config/settings.yaml: old_sku_max: Invalid input: expected number' });
    expect(rules.find((r) => r.name === 'seasons.yaml')!.error).toBe('config/seasons.yaml: occasions: Required');
    expect(rules.find((r) => r.name === 'retail_prices.yaml')).not.toHaveProperty('error');
    expect(rules.every((r) => /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.modified))).toBe(true);
  });

  it('catalog age in hours under 48 h, else days (Python half-even rounding)', () => {
    expect(catalogAge('2026-11-30T10:00:00', '2026-11-30T22:00:00')).toBe('12 h');
    expect(catalogAge('2026-11-30T10:00:00', '2026-11-30T12:30:00')).toBe('2 h');
    expect(catalogAge('2026-11-26T10:00:00', '2026-11-30T10:00:00')).toBe('4 days');
    expect(catalogAge(null)).toBeNull();
    expect(catalogAge('garbage', '2026-11-30T10:00:00')).toBeNull();
  });
});

describe('missing references, mismatches, re-opened', () => {
  it('groups NO_REFERENCE results by what is missing, leaves Done products out', async () => {
    await seeded();
    const detail = JSON.stringify({ missing: { configuration: 'Plushpop Card', variant: null, size: 3, license: 'Disney' } });
    exec(h, "UPDATE check_results SET status='NO_REFERENCE', detail=?, reason='no price' WHERE check_item='price'", detail);
    expect(missingReferences(h.db, () => false)).toEqual([{ area: 'price', what: 'Plushpop Card · 3-pack · Disney', count: 3,
      prices: '$19 ×1, $30 ×1, $13 ×1', examples: [
        { sku: 'LP16001', handle: 'penguin', title: 'Holiday Penguin Plushpop Card' },
        { sku: 'LP16002', handle: 'moose', title: 'Christmas Moose Plushpop Card' },
        { sku: 'LP16003', handle: 'tree', title: 'Tree Pop-Up Card' }] }]);
    expect(missingReferences(h.db, (x) => x !== 'tree')[0]).toMatchObject({ count: 1, prices: '$13 ×1' });
  });

  it('lists grid-only members and products without an Odoo record', async () => {
    await seeded();
    exec(h, "UPDATE collection_products SET source='grid_only' WHERE handle='tree'");
    exec(h, "INSERT INTO products(handle, sku, title) VALUES('orphan', 'LP777', 'Orphan')");
    exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('xmas', 'orphan', 9)");
    const groups = Object.fromEntries(mismatches(h.db).map((g) => [g.kind, g.items]));
    expect(groups.grid_only).toEqual([{ handle: 'tree', sku: 'LP16003', title: 'Tree Pop-Up Card', collections: ['xmas'],
      detail: 'Shown on the live collection page (Constructor) but not in the Shopify collection' }]);
    expect(groups.not_in_odoo).toEqual([{ handle: 'orphan', sku: 'LP777', title: 'Orphan', collections: ['xmas'], detail: 'SKU LP777 is not in the Odoo export' }]);
  });

  it('shows Done products a scan re-opened, with the change list', async () => {
    await seeded();
    insertOdoo(h, 'LP16099', 'Lovepop Card', null, 1, { sku: 'LP16099' });
    markDone(h, productRow(h, 'moose')!);
    exec(h, "UPDATE products SET price=24 WHERE handle='moose'");
    reopenChanged(h, [productRow(h, 'moose')!]);
    const d = await dashboard(h, { providers: [new RuleProvider()], today: '2026-11-30' });
    expect(d.reopened).toEqual([{ key: 'LP16002', handle: 'moose', title: 'Christmas Moose Plushpop Card',
      reopened_at: expect.stringMatching(/^\d{4}-/), reopen_diff: ['price $30 → $24'] }]);
  });
});
