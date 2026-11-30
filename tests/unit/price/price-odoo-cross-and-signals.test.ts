// Port of tests/test_price.py §8 Odoo cross-checks, unknown Flash Sale status and license signals.
import { expect, it } from 'vitest';
import { FAIL, MANUAL, PASS, SKIPPED } from '@/lib/checks/model';
import { ODOO_COMPARE, ODOO_MSRP, ODOO_RETAIL, PRICE, SIGNALS } from '@/lib/domain/check-items';
import { prod, run } from './price-test-setup';

const T = 'tests/test_price.py::';

// ---------------------------------------------------------------- §8 Odoo cross-checks
it(`[py:${T}test_odoo_original_price_vs_reference]`, async () => {
  expect((await run(prod('LP16500', 'Lovepop Card', 13, { msrp: 13 })))[ODOO_MSRP]!.status).toBe(PASS);
  const r = (await run(prod('LP16500', 'Lovepop Card', 13, { msrp: 15 })))[ODOO_MSRP]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toBe('Odoo original price $15, rule $13');
  expect((await run(prod('LP16500', 'Lovepop Card', 13, { msrp: null })))[ODOO_MSRP]!.status).toBe(MANUAL);
  expect((await run(prod('VB16400', 'Lovepop Card Pack', 44, { unit_count: 4, msrp: 52 })))[ODOO_MSRP]!.status).toBe(SKIPPED);
  expect((await run(prod('PA8472', 'Paperpop Card Pack', 49, { unit_count: 12, msrp: 84 })))[ODOO_MSRP]!.status).toBe(SKIPPED);
});

it(`[py:${T}test_odoo_selling_price_sync]`, async () => {
  const r = (await run(prod('LP16500', 'Lovepop Card', 13, { retail: 15 })))[ODOO_RETAIL]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toBe('Site $13, Odoo $15 – sync issue?');
  const p = prod('LP16500', 'Lovepop Card', 13);
  p.odoo!.retail_price = 0;
  expect((await run(p))[ODOO_RETAIL]!.status).toBe(MANUAL);
});

it(`[py:${T}test_odoo_compare_at]`, async () => {
  expect((await run(prod('LP16500', 'Lovepop Card', 13, { compare_at: null, odoo_compare: 0 })))[ODOO_COMPARE]!.status).toBe(PASS);
  const r = (await run(prod('LP16500', 'Lovepop Card', 13, { compare_at: 15.0, odoo_compare: 0 })))[ODOO_COMPARE]!;
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toBe('Site compare-at $15, Odoo none');
});

// ---------------------------------------------------------------- unknown Flash Sale status
it(`[py:${T}test_unknown_flash_status_softens_mismatch_only_when_site_differs_from_odoo]`, async () => {
  let p = prod('LP16500', 'Lovepop Card', 9, { retail: 13, flash: null });
  const rs = await run(p);
  expect(rs[PRICE]!.status).toBe(MANUAL);
  expect(rs[PRICE]!.reason).toContain('Flash Sale status unknown');
  expect(rs[ODOO_RETAIL]!.status).toBe(MANUAL);
  p = prod('LP16500', 'Lovepop Card', 15, { flash: null }); // site == Odoo retail: no flash price
  expect((await run(p))[PRICE]!.status).toBe(FAIL);
});

// ---------------------------------------------------------------- license signals
it(`[py:${T}test_license_signal_from_pdp_metafield_and_title]`, async () => {
  let p = prod('LP16700', 'Lovepop Card', 13, { title: 'Star Wars™ Grogu™ Pop-Up Card' });
  const rs = await run(p);
  expect(rs[SIGNALS]!.status).toBe(MANUAL);
  expect(rs[SIGNALS]!.reason).toContain("title mentions 'Star Wars™'");
  p = prod('LP16701', 'Lovepop Card', 15, { license: 'Harry Potter' });
  p.metafields = { license_property: 'Not Applicable' };
  expect((await run(p))[SIGNALS]!.reason).toContain('PDP license_property = Not Applicable');
  p.metafields = { license_property: 'Harry Potter' };
  expect((await run(p))[SIGNALS]!.status).toBe(PASS);
});
