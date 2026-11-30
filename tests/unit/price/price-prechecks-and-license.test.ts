// Port of tests/test_price.py §0 pre-checks / old SKUs and §1 license (docs/business-rules/PRICING_RULES.md).
import { expect, it } from 'vitest';
import { FAIL, MANUAL, NO_REFERENCE, PASS, SKIPPED } from '@/lib/checks/model';
import { PRICE_ITEMS } from '@/lib/domain/check-items';
import { price, prod, run } from './price-test-setup';

const T = 'tests/test_price.py::';

// ---------------------------------------------------------------- §0 pre-checks and old SKUs
it(`[py:${T}test_skip_configuration]`, async () => {
  const rs = await run(prod('PA1', 'Subscription Pack', 30));
  for (const r of Object.values(rs)) {
    expect(r.status).toBe(SKIPPED);
    expect(r.reason).toContain('Subscription Pack');
  }
});

it(`[py:${T}test_flash_sale_skips_every_price_row]`, async () => {
  const rs = await run(prod('VB18530', 'Assorted Pack', 129, { flash: true, retail: 149 }));
  expect(new Set(Object.keys(rs))).toEqual(new Set(PRICE_ITEMS));
  for (const r of Object.values(rs)) {
    expect(r.status).toBe(SKIPPED);
    expect(r.reason).toBe('Flash Sale – price not checked');
  }
});

it(`[py:${T}test_not_in_odoo]`, async () => {
  const p = prod('LP1', 'Lovepop Card', 13);
  p.odoo = null;
  expect((await price(p)).status).toBe(MANUAL);
  expect((await price(p)).reason).toContain('Not in Odoo');
});

it(`[py:${T}test_multiple_variants]`, async () => {
  const p = prod('LP16500', 'Lovepop Card', 13);
  p.variant_count = 2;
  expect((await price(p)).status).toBe(MANUAL);
  expect((await price(p)).reason).toBe('Unexpected multiple variants');
});

it(`[py:${T}test_exact_price_passes]`, async () => {
  expect((await price(prod('LP16500', 'Lovepop Card', 13))).status).toBe(PASS);
});

it(`[py:${T}test_above_reference_fails_with_reason]`, async () => {
  const r = await price(prod('LP16500', 'Lovepop Card', 15));
  expect(r.status).toBe(FAIL);
  expect(r.reason).toBe('Expected $13 (Lovepop Card · non-license = $13), site shows $15');
});

it(`[py:${T}test_old_sku_below_reference_passes_with_note]`, async () => {
  const r = await price(prod('LP2637', 'Lovepop Card', 9));
  expect(r.status).toBe(PASS);
  expect(r.reason).toBe('Old SKU – below standard price (permanent sale list): $9 vs $13');
});

it(`[py:${T}test_new_sku_below_reference_is_raised_for_manual_check]`, async () => {
  // Vi 2026-11-12: the old/new cut-off is approximate → a newer SKU below the reference is MANUAL, not FAIL.
  const r = await price(prod('LP16500', 'Lovepop Card', 9));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('SKU not counted as old (SKU number 16500 > 5000)');
});

it(`[py:${T}test_old_sku_cutoff_is_5000]`, async () => {
  expect((await price(prod('LP5000', 'Lovepop Card', 9))).status).toBe(PASS);
  expect((await price(prod('LP5001', 'Lovepop Card', 9))).status).toBe(MANUAL);
  expect((await price(prod('LP5001', 'Lovepop Card', 15))).status).toBe(FAIL); // above the reference is always FAIL
});

it(`[py:${T}test_sentiment_set_age_from_components_ignoring_design_sentiment]`, async () => {
  // VB15998 Dad's Touchdown … Sentiment Set = LP2432 (old) + PD15997 (sentiment) → old → $11 vs $15 = PASS
  const r = await price(prod('VB15998', 'Lovepop & Sentiment Card', 11, { components: ['LP2432', 'PD15997'] }));
  expect(r.status).toBe(PASS);
  expect(r.reason).toContain('Old SKU');
});

it(`[py:${T}test_mixed_pack_below_reference_is_manual]`, async () => {
  // Like VB16013 Beach Day 3-Pack, but with a component that is old under the 5000 cut-off (LP2432).
  const p = prod('VB16013', 'Lovepop Card Pack', 40, { components: ['LP13685', 'LP13686', 'LP2432'], unit_count: 4 });
  const r = await price(p);
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('Pack mixes old and new SKUs: LP2432 old; LP13685, LP13686 new');
});

it(`[py:${T}test_lp6753_pack_below_reference_is_manual]`, async () => {
  // The docs' VB16013 example (LP6753): above the 5000 cut-off, so it is raised for a manual check (Vi 2026-11-12).
  const p = prod('VB16013', 'Lovepop Card Pack', 40, { components: ['LP13685', 'LP13686', 'LP6753'], unit_count: 4 });
  const r = await price(p);
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('permanent sale list');
});

it(`[py:${T}test_pack_without_components_below_reference_is_manual]`, async () => {
  const r = await price(prod('PA2873', 'Stickerpop', 7, { unit_count: 5 }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('SKU age is unknown');
});

// ---------------------------------------------------------------- §1 license (x_taxonomy_license only)
it(`[py:${T}test_license_price_used_when_taxonomy_license_set]`, async () => {
  expect((await price(prod('LP16600', 'Lovepop Card', 15, { license: 'Harry Potter' }))).status).toBe(PASS);
});

it(`[py:${T}test_lp_licensed_product_is_ignored]`, async () => {
  // Penguin Plushpop: lp_licensed_product True (royalty partnership), no taxonomy license → non-license $19
  const p = prod('LP5784', 'Plushpop Card', 19, { ptype: 'Plushpop Card', extra: { is_licensed: true, license_brand: 'Plushpop' } });
  const r = await price(p);
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toContain('non-license');
});

it(`[py:${T}test_license_price_missing_is_no_reference]`, async () => {
  const r = await price(prod('LP3158', 'Removable Sculpture Card', 15, { license: 'Star Wars' }));
  expect(r.status).toBe(NO_REFERENCE);
  expect(r.reason).toBe('No license price for Removable Sculpture Card yet – please provide');
});

it(`[py:${T}test_license_only_line_non_licensed_is_no_reference]`, async () => {
  expect((await price(prod('CP16000', 'Flower Bud Bouquet', 24))).status).toBe(NO_REFERENCE);
  expect((await price(prod('CP16000', 'Flower Bud Bouquet', 24, { license: 'Star Wars' }))).status).toBe(PASS);
});

it(`[py:${T}test_unknown_configuration_is_no_reference]`, async () => {
  const r = await price(prod('LP16000', 'Hologram Card', 12));
  expect(r.status).toBe(NO_REFERENCE);
  expect(r.reason).toContain('New configuration');
});
