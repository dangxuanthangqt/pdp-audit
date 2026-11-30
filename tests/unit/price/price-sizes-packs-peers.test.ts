// Port of tests/test_price.py sized items, §4 packs and bundles, §5 peer mode.
import { expect, it } from 'vitest';
import { FAIL, MANUAL, NO_REFERENCE, PASS, type CheckStatus } from '@/lib/checks/model';
import { withPytestIds } from '../../helpers/pytest-ids';
import { newPeerIndex, price, prod } from './price-test-setup';

const T = 'tests/test_price.py::';

// ---------------------------------------------------------------- sized items
it(`[py:${T}test_sizes_from_odoo_or_title]`, async () => {
  expect((await price(prod('PA2618', 'Stickerpop', 13, { title: 'Stickerpop™: Monarch Butterfly (5-Pack)', unit_count: 5 }))).status).toBe(PASS);
  expect((await price(prod('PA2687', 'Stickerpop', 3, { title: 'Stickerpop™: Hibiscus Bloom' }))).status).toBe(PASS); // single
  expect((await price(prod('PA3005', 'Stickerpop', 26, { title: 'Stickerpop™: Favorites (Assorted 15-Pack)' }))).status).toBe(PASS);
});

it(`[py:${T}test_size_without_price_is_no_reference]`, async () => {
  const r = await price(prod('PA16863', 'Stickerpop', 15, { title: 'Gold Christmas Tree Stickerpop™ (3-Pack)', unit_count: 3 }));
  expect(r.status).toBe(NO_REFERENCE);
  expect(r.reason).toBe('No price for Stickerpop 3-pack yet – please provide');
});

it(`[py:${T}test_size_disagreement_is_manual]`, async () => {
  const r = await price(prod('VB8472', 'Paperpop Card Pack', 39, { title: 'Traditions Box Set (Assorted 12-Pack): Paperpop® Card', unit_count: 1 }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('Odoo lp_unit_sku = 1, title says 12-Pack');
});

it.each(withPytestIds(`${T}test_advent`, [
  ['Winter Woodland 12 Day Holiday Advent Calendar', null, 34, PASS],
  ['Harry Potter™ 12 Days Of Magic Holiday Advent Calendar', 'Harry Potter', 39, PASS],
  ['Snowden Christmas Market 24 Day Advent Calendar', null, 42, PASS],
  ["Advent Calendar: Pancake the Penguin's Christmas Adventure", null, 39, MANUAL],
] as [string, string | null, number, CheckStatus][]))('%s', async (_id, title, lic, price_, status) => {
  expect((await price(prod('PA16300', 'Advent Calendar', price_, { title, license: lic }))).status).toBe(status);
});

it(`[py:${T}test_adventure_boxes_share_advent_table]`, async () => {
  expect((await price(prod('PA16301', 'Adventure Boxes', 42, { title: 'Village 24-Day Adventure Box' }))).status).toBe(PASS);
});

it(`[py:${T}test_little_blooms_5_pack_fixed]`, async () => {
  expect((await price(prod('PA5901', 'Little Blooms', 20, { unit_count: 5 }))).status).toBe(PASS);
  expect((await price(prod('PA5902', 'Little Blooms', 22, { unit_count: 5 }))).status).toBe(FAIL);
});

// ---------------------------------------------------------------- §4 packs and bundles
it(`[py:${T}test_fixed_pack_price]`, async () => {
  const r = await price(prod('VB16400', 'Lovepop Card Pack', 44, { unit_count: 4 }));
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toBe('Pop-Up Card 4-Pack · non-license = $44');
});

it(`[py:${T}test_pack_with_null_fixed_price_uses_mode_and_no_reference]`, async () => {
  const peers = await newPeerIndex();
  for (const p_ of [60, 60, 60, 60, 65]) peers.add(['Lovepop Card Pack', null, 5, true], p_);
  const r = await price(prod('VB16401', 'Lovepop Card Pack', 60, { unit_count: 5, license: 'Star Wars' }), peers);
  expect(r.status).toBe(NO_REFERENCE);
  expect(r.reason).toContain('No fixed price on file for Pop-Up Card 5-Pack (license)');
  expect(r.detail.mode_status).toBe(PASS);
  expect(r.detail.distribution).toEqual({ $60: 4, $65: 1 });
});

it(`[py:${T}test_pop_up_card_3_pack_non_license_34]`, async () => {
  // Vi 2026-11-12: Pop-Up Card 3-Pack non-license = $34
  const r = await price(prod('VB16402', 'Lovepop Card Pack', 34, { unit_count: 3 }));
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toBe('Pop-Up Card 3-Pack · non-license = $34');
});

it(`[py:${T}test_plushpop_card_and_bouquet_non_license_34]`, async () => {
  // Vi 2026-11-12: Plushpop Card & Bouquet non-license = $34 (license $39)
  let p = prod('VB16403', 'Bouquet & Card Bundle', 34, { components: ['LP9002', 'CP7000'], unit_count: 2 });
  expect((await price(p)).status).toBe(PASS);
  p = prod('VB16404', 'Bouquet & Card Bundle', 39, { components: ['LP9002', 'CP7000'], unit_count: 2, license: 'Star Wars' });
  expect((await price(p)).status).toBe(PASS);
});

it(`[py:${T}test_light_music_pack_subtype]`, async () => {
  let r = await price(prod('VB16385', 'Light & Music Card Pack', 50, { title: 'Birthday Music & Lights Card 3-Pack', unit_count: 3 }));
  expect(r.status).toBe(PASS);
  r = await price(prod('VB16998', 'Light & Music Card Pack', 50, { title: 'Sounds of Halloween 3-Pack', unit_count: 3, components: ['LP16001'] }));
  expect(r.status).toBe(PASS); // subtype from component title
  r = await price(prod('VB8555', 'Light & Music Card Pack', 46, { title: 'Halloween Card 3-Pack', unit_count: 3 }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('type not identifiable');
});

it(`[py:${T}test_card_bouquet_bundle_from_components]`, async () => {
  // VB10394 = LP8502 Lovepop card + CP8511 Suncatcher Bouquet → Pop-Up Card & Suncatcher Bouquet $39
  const p = prod('VB10394', 'Bouquet & Card Bundle', 39, { ptype: 'Assortment', components: ['LP8502', 'CP8511'], unit_count: 2 });
  const r = await price(p);
  expect(r.status).toBe(PASS);
  expect(r.rule_text.startsWith('Pop-Up Card & Suncatcher Bouquet')).toBe(true);
});

it(`[py:${T}test_card_bouquet_bundle_from_title_when_no_components]`, async () => {
  const p = prod('PA4000', 'Bouquet & Card Bundle', 42, { title: 'Birthday Pop-Up Card & Luxe Bouquet Bundle', unit_count: 2 });
  expect((await price(p)).status).toBe(PASS);
});

it(`[py:${T}test_card_bouquet_bundle_unknown_uses_mode_of_all_bundles]`, async () => {
  const peers = await newPeerIndex();
  for (const p_ of [34, 34, 34, 39]) peers.add(['Bouquet & Card Bundle', 'lovepop + bouquet', 2, false], p_);
  const r = await price(prod('PA3101', 'Bouquet & Card Bundle', 39, { title: 'Thinking of You Bundle', unit_count: 2 }), peers);
  expect(r.status).toBe(FAIL);
  expect(r.reason.startsWith('Bundle components unknown; Peer mode is $34 (3 of 4 SKUs)')).toBe(true);
});

// ---------------------------------------------------------------- §5 peer mode
async function centerpiecePeers(...prices: number[]) {
  const peers = await newPeerIndex();
  for (const p_ of prices) peers.add(['Centerpiece', null, 1, false], p_);
  return peers;
}

it(`[py:${T}test_mode_pass_fail_tie_small]`, async () => {
  const peers = await centerpiecePeers(24, 24, 24, 24, 39);
  expect((await price(prod('CP16008', 'Centerpiece', 24, { unit_count: 1 }), peers)).status).toBe(PASS);
  let r = await price(prod('CP16007', 'Centerpiece', 39, { unit_count: 1 }), peers);
  expect(r.status).toBe(FAIL);
  expect(r.reason).toBe('Peer mode is $24 (4 of 5 SKUs); this SKU is $39');
  r = await price(prod('CP16009', 'Centerpiece', 24, { unit_count: 1 }), await centerpiecePeers(24, 24, 19, 19));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('$19 ×2, $24 ×2');
  r = await price(prod('CP16010', 'Centerpiece', 30, { unit_count: 1 }), await centerpiecePeers(30, 24));
  expect(r.status).toBe(PASS);
  expect(r.reason).toBe('Only 2 SKU(s) to compare ($24 ×1, $30 ×1)');
});

it(`[py:${T}test_mode_without_catalog_index_is_manual]`, async () => {
  const r = await price(prod('CP16011', 'Centerpiece', 24, { unit_count: 1 }), await newPeerIndex({ ready: false }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('refresh-catalog');
});
