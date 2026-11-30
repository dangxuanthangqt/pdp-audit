// Port of tests/test_price.py §3 variants (docs/business-rules/PRICING_RULES.md).
import { expect, it } from 'vitest';
import { FAIL, MANUAL, NO_REFERENCE, PASS, type CheckStatus } from '@/lib/checks/model';
import { PRICE, SIGNALS } from '@/lib/domain/check-items';
import { withPytestIds } from '../../helpers/pytest-ids';
import { price, prod, run } from './price-test-setup';

const T = 'tests/test_price.py::';

it(`[py:${T}test_plushpop_standard_and_removable]`, async () => {
  expect((await price(prod('LP16100', 'Plushpop Card', 19, { ptype: 'Plushpop Card' }))).status).toBe(PASS);
  const r = await price(prod('LP8524', 'Plushpop Card', 24, { ptype: 'Removable Plushpop Card' })); // Christmas Moose
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toContain('removable');
});

it(`[py:${T}test_plushpop_licensed_standard_21_and_licensed_removable_no_reference]`, async () => {
  expect((await price(prod('LP8849', 'Plushpop Card', 21, { ptype: 'Plushpop Card', license: 'Star Wars' }))).status).toBe(PASS);
  expect((await price(prod('LP16101', 'Plushpop Card', 24, { ptype: 'Removable Plushpop Card', license: 'Star Wars' }))).status)
    .toBe(NO_REFERENCE);
});

it(`[py:${T}test_plushpop_sentiment_set_uses_component_type]`, async () => {
  let p = prod('VB16779', 'Plushpop & Sentiment Card', 26, { ptype: 'Design Sentiment Bundle', components: ['LP9001', 'PD15997'] });
  expect((await price(p)).status).toBe(PASS);
  expect((await price(p)).rule_text).toContain('removable');
  p = prod('VB16780', 'Plushpop & Sentiment Card', 21, { ptype: 'Design Sentiment Bundle', components: ['LP9002', 'PD15997'] });
  expect((await price(p)).status).toBe(PASS);
  expect((await price(p)).rule_text).toContain('standard');
});

it(`[py:${T}test_plushpop_description_fallback_when_odoo_type_missing]`, async () => {
  const p = prod('LP16102', 'Plushpop Card', 24, { ptype: null,
    description: 'Slide out your character and place it on a desk, bookshelf, or windowsill.' });
  expect((await price(p)).status).toBe(PASS);
  expect((await price(p)).rule_text).toContain('removable');
});

it(`[py:${T}test_plushpop_odoo_vs_description_disagreement_flags_signal]`, async () => {
  const p = prod('LP16103', 'Plushpop Card', 24, { ptype: 'Removable Plushpop Card', description: 'A cute plush card.' });
  const rs = await run(p);
  expect(rs[PRICE]!.status).toBe(PASS); // price keeps using Odoo
  expect(rs[SIGNALS]!.status).toBe(MANUAL);
  expect(rs[SIGNALS]!.reason).toContain('Removable plush');
});

it.each(withPytestIds(`${T}test_light_and_music_single`, [
  ['A Thrill of Hope Nativity Light-Up Pop-Up Card', 17, true],
  ['Christmas Train Music and Lights Pop-Up Card', 19, true],
  ['Christmas Train Music and Lights Pop-Up Card', 17, false],
] as const))('%s', async (_id, title, price_, ok) => {
  expect((await price(prod('LP16200', 'Light & Music Card', price_, { title }))).status === PASS).toBe(ok);
});

it(`[py:${T}test_light_and_music_single_without_keyword_is_manual]`, async () => {
  const r = await price(prod('LP16201', 'Light & Music Card', 17, { title: 'Holiday Glow Pop-Up Card' }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('not identifiable');
});

it(`[py:${T}test_light_and_music_sentiment_set_falls_back_to_description]`, async () => {
  const p = prod('VB16202', 'Light & Music & Sentiment Card', 21, { title: 'Joyful Village Pop-Up Card and Sentiment Set',
    description: 'This Music & Lights card plays a carol.' });
  expect((await price(p)).status).toBe(PASS);
});

it.each(withPytestIds(`${T}test_ornament_card`, [
  ['Santa Sleigh Ride Metal Ornament Card', 'Metal Ornament Card', 24, PASS],
  ['Peace on Earth Angel Slicegami Ornament Card™', 'Ornament', 13, PASS],
  ['Holiday Cardinal Classic Ornament Card', 'Ornament', 13, PASS],
  ['Holiday Cardinal Ornament Card', 'Ornament', 13, MANUAL], // generic title: type unknown
  ['Holiday Star Slicegami Ornament Card™', 'Metal Ornament Card', 24, MANUAL], // Odoo and title disagree
] as [string, string, number, CheckStatus][]))('%s', async (_id, title, ptype, price_, status) => {
  expect((await price(prod('LP16030', 'Ornament Card', price_, { title, ptype }))).status).toBe(status);
});

it(`[py:${T}test_wreaths_by_cp_number]`, async () => {
  // Vi 2026-11-27: wreath_new_min = 5000. CP5048 Enchantingly Eerie Halloween Wreath is now new: expected $19.
  let r = await price(prod('CP5048', 'Wreaths', 19));
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toContain('new wreath');
  // An old wreath (< 5000): expected $24, selling $19 → PASS via the old-SKU allowance
  r = await price(prod('CP4990', 'Wreaths', 19));
  expect(r.status).toBe(PASS);
  expect(r.reason).toContain('Old SKU');
  expect(r.rule_text).toContain('old wreath');
  expect((await price(prod('CP6115', 'Wreaths', 19))).status).toBe(PASS); // new
  expect((await price(prod('CP6116', 'Wreaths', 24))).status).toBe(FAIL); // new, too high
  expect((await price(prod('CP5020', 'Wreaths', 26, { license: 'Star Wars' }))).status).toBe(PASS); // licensed
  expect((await price(prod('VB17000', 'Wreaths & Sentiment Card', 21, { components: ['CP6200', 'PD15997'] }))).status).toBe(PASS);
});

it(`[py:${T}test_nesting_card]`, async () => {
  expect((await price(prod('PA5711', 'Nesting Card', 24, { license: 'Star Wars' }))).status).toBe(PASS);
  expect((await price(prod('PA5712', 'Nesting Card', 19, { license: 'Star Wars' }))).status).toBe(FAIL);
  let r = await price(prod('PA5125', 'Nesting Card', 19, { title: 'Birthday Party Animals 4-in-1 Nesting Card' }));
  expect(r.status).toBe(PASS);
  expect(r.reason).toBe("Has occasion 'Birthday' but priced $19 – rule says $24");
  r = await price(prod('PA4843', 'Nesting Card', 24, { title: 'Roses 4-in-1 Nesting Card', occasion: 'Any time' }));
  expect(r.status).toBe(PASS);
  expect(r.reason).toContain('No occasion but priced $24');
  expect((await price(prod('PA4844', 'Nesting Card', 22, { title: 'Roses 4-in-1 Nesting Card' }))).status).toBe(FAIL);
});

it(`[py:${T}test_grand_bouquet_has_its_own_price]`, async () => {
  // Vi 2026-11-12: Grand Bouquet stays in Bouquet configs but has its own price.
  let r = await price(prod('CP3578', 'Bouquet', 29, { title: 'Red Rose Grand Bouquet' }));
  expect(r.status).toBe(PASS);
  expect(r.rule_text).toBe('Bouquet · Grand Bouquet · non-license = $29');
  r = await price(prod('VB15096', 'Bouquet & Sentiment Card', 31, { title: 'Red Rose Anniversary Grand Bouquet and Sentiment Set for Wife' }));
  expect(r.status).toBe(PASS);
  expect((await price(prod('CP16000', 'Bouquet', 21, { title: 'Peony Bouquet' }))).status).toBe(PASS); // normal bouquet unchanged
  r = await price(prod('CP16001', 'Bouquet', 29, { title: 'Star Wars™ Grand Bouquet', license: 'Star Wars' }));
  expect(r.status).toBe(NO_REFERENCE);
});

it(`[py:${T}test_gilded_gold_upgrade_prices]`, async () => {
  // Vi 2026-11-12: Gilded Gold = upgraded version of the normal line, higher price (site prices taken as the rule).
  expect((await price(prod('CP15965', 'Suncatcher Bouquet', 34, { title: 'Gilded Gold Poinsettia Suncatcher Bouquet' }))).status).toBe(PASS);
  expect((await price(prod('VB17565', 'Suncatcher Bouquet & Sentiment Card', 36,
    { title: 'Gilded Gold Poinsettia Christmas Suncatcher Bouquet and Golden Year Sentiment Set' }))).status).toBe(PASS);
  expect((await price(prod('LP16934', 'Lovepop Card', 15, { title: 'Gilded Gold Stained Glass Nativity Window Pop-Up Card' }))).status).toBe(PASS);
  expect((await price(prod('CP15999', 'Suncatcher Bouquet', 29, { title: 'Sunny Suncatcher Bouquet' }))).status).toBe(PASS); // normal line
  // Gilded Gold in a configuration without a Gilded Gold price → ask Vi
  const r = await price(prod('CP16100', 'Luxe Bouquet', 40, { title: 'Gilded Gold Rose Luxe Bouquet' }));
  expect(r.status).toBe(NO_REFERENCE);
  expect(r.reason).toContain('Gilded Gold');
});

it(`[py:${T}test_ok_go_collaboration_is_manual]`, async () => {
  // Vi 2026-11-12: OK Go collaboration = edge case.
  for (const [cfg, p_] of [['Lovepop Card', 15], ['Lovepop & Sentiment Card', 17], ['Light & Music & Sentiment Card', 21]] as const) {
    const r = await price(prod('VB13657', cfg, p_, { title: 'OK Go: Love Pop-Up Card and Timeless Melody Sentiment Set' }));
    expect(r.status).toBe(MANUAL);
    expect(r.reason).toContain('OK Go collaboration');
  }
});

it(`[py:${T}test_bouquet_sentiment_set_at_26_is_manual]`, async () => {
  // Vi 2026-11-12: non-license sets at $26 are probably old bouquets – flag for a manual check, don't fail.
  const r = await price(prod('VB16396', 'Bouquet & Sentiment Card', 26, { title: 'Grill Master Birthday Bouquet and Sentiment Set' }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('old bouquet line');
  expect((await price(prod('VB16397', 'Bouquet & Sentiment Card', 25, { title: 'X Bouquet and Sentiment Set' }))).status).toBe(FAIL);
});

it(`[py:${T}test_licensed_bouquet_old_26_new_24]`, async () => {
  // Vi 2026-11-12: old licensed bouquets $26, new ones $24.
  expect((await price(prod('CP4945', 'Bouquet', 26, { license: 'Harry Potter' }))).status).toBe(PASS);
  let r = await price(prod('CP3133', 'Bouquet', 17, { license: 'Harry Potter' })); // old, on permanent sale
  expect(r.status).toBe(PASS);
  expect(r.reason).toContain('Old SKU');
  expect((await price(prod('CP5640', 'Bouquet', 24, { license: 'Harry Potter' }))).status).toBe(PASS);
  r = await price(prod('CP5196', 'Bouquet', 26, { license: 'Harry Potter' })); // new by number, old-line price
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('old-line price');
  expect((await price(prod('CP5641', 'Bouquet', 29, { license: 'Harry Potter' }))).status).toBe(FAIL);
});

it(`[py:${T}test_single_item_config_sold_as_pack_is_manual]`, async () => {
  // Vi 2026-11-12: VB12660 Envelope 3-Pack is correctly a Money Holder – edge case, check by hand.
  const r = await price(prod('VB12660', 'Money Holder', 33, { title: 'Year of the Horse Lunar New Year Envelope 3-Pack', unit_count: 3 }));
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toContain('Edge case: Money Holder sold as a 3-pack');
  // Configurations whose price already covers a pack are not affected
  expect((await price(prod('PA5103', 'Gift Card Holder', 20, { unit_count: 6 }))).status).toBe(PASS);
  expect((await price(prod('VB15998', 'Lovepop & Sentiment Card', 15, { unit_count: 2 }))).status).toBe(PASS);
});

it(`[py:${T}test_nesting_occasion_from_odoo_field]`, async () => {
  const r = await price(prod('PA6736', 'Nesting Card', 19, { title: 'Beautiful 4-in-1 Nesting Card', occasion: 'Mother’s Day' }));
  expect(r.reason).toContain("Has occasion 'Mother's Day'");
});
