// Port of tests/test_description.py: automatic description checks (docs/business-rules/DESCRIPTION_RULES.md),
// with real examples from lovepop.com.
import { expect, it } from 'vitest';
import type { CheckResult } from '@/lib/checks/model';
import { D_COVER_INSIDE, D_PRESENT, D_SPELLING } from '@/lib/domain/check-items';
import type { CheckProduct } from '@/lib/domain/product';
import type { DescriptionRules } from '@/lib/rules/schemas-description';
import { portedModule } from '../../helpers/ported-module';

const T = 'tests/test_description.py::';

const LP5809 = 'Size:\n3D pop-up card is 5 inches wide by 7 inches tall.\nQuantity:\n- Includes one card with a slide out note ' +
  'that can be personalized and sent directly to recipient\n- Premium envelope (extra postage may be required)';
const LP4288 = 'Size:\nMeowy Little Christmas Cats pop-up card is 5 inches wide by 7 inches tall.\nQuantity:\nOne Lovepop with ' +
  'one blank envelope and the Lovepop Note, a little note card that slides away with your own personal touch.';
const PLUSHPOP = 'Cover: Merry Christmas\nInside: Blank\nDescription: Introducing Plushpop – a greeting card that opens to ' +
  'reveal a 3D pop-up plush character! This unique gift is a plush and card in one.\n3D plush pop-up card ' +
  'measures 6”x8”';
const OLD_STYLE = 'The mint green front cover of this pop-up card features a view of Santa Claus and a reindeer through the ' +
  'windshield of a car.';

function prod(text: string, cfg = 'Lovepop Card', cover: string | null = null, inside: string | null = null): CheckProduct {
  return { handle: 'h', sku: 'LP1', description_text: text, cover_text: cover, inside_text: inside, odoo: { product_configuration: cfg } };
}

const mod = () => portedModule('lib/checks/description.ts');
type Checker = { check(p: CheckProduct): CheckResult[] };

/** The module-scoped pytest fixture `checker`. */
let shared: Checker | undefined;
async function checker(): Promise<Checker> {
  if (!shared) {
    const [{ DescriptionChecker }, { makeSpellChecker }] = await Promise.all([mod(), portedModule('lib/checks/spelling/py-spellchecker.ts')]);
    shared = new DescriptionChecker({ min_paragraph_words: 12, spell_whitelist: ['pinecones'] }, makeSpellChecker(),
      new Set(['Lovepop', 'Plushpop']), new Set(['grinch']));
  }
  return shared;
}
async function newChecker(cfg: DescriptionRules): Promise<Checker> {
  return new (await mod()).DescriptionChecker(cfg);
}
const result = (c: Checker, p: CheckProduct, item: string): CheckResult => c.check(p).find((r) => r.check_item === item)!;

it(`[py:${T}test_description_missing_when_only_size_and_quantity]`, async () => {
  const c = await checker();
  for (const text of [LP5809, LP4288]) {
    const r = result(c, prod(text), D_PRESENT);
    expect(r.status).toBe('MANUAL');
    expect(r.reason).toContain('No product description paragraph');
  }
  expect(result(c, prod(''), D_PRESENT).reason).toBe('No description text at all');
});

it(`[py:${T}test_description_present]`, async () => {
  const { productParagraph } = await mod();
  expect(productParagraph(PLUSHPOP, 12)!.startsWith('Introducing Plushpop')).toBe(true);
  expect(result(await checker(), prod(OLD_STYLE), D_PRESENT).status).toBe('PASS');
});

it(`[py:${T}test_cover_inside_missing_on_single_card_is_manual]`, async () => {
  // Vi 2026-11-27: a card without Cover/Inside lines = MANUAL.
  const c = await checker();
  let r = result(c, prod(OLD_STYLE), D_COVER_INSIDE);
  expect(r.status).toBe('MANUAL');
  expect(r.reason).toBe("No 'Cover:' and no 'Inside:' line in the description");
  r = result(c, prod(PLUSHPOP, 'Plushpop Card', 'Merry Christmas', null), D_COVER_INSIDE);
  expect(r.status).toBe('MANUAL');
  expect(r.reason).toBe("No 'Inside:' line in the description");
  expect(result(c, prod(PLUSHPOP, 'Plushpop Card', 'Merry Christmas', 'Blank'), D_COVER_INSIDE).status).toBe('PASS');
});

it(`[py:${T}test_cover_inside_only_for_single_cards]`, async () => {
  const c = await checker();
  const { isSingleCard } = await mod();
  for (const cfg of ['Lovepop & Sentiment Card', 'Lovepop Card Pack', 'Bouquet & Card Bundle', 'Bouquet']) {
    expect(result(c, prod(OLD_STYLE, cfg), D_COVER_INSIDE).status).toBe('SKIPPED');
  }
  expect(isSingleCard('Light & Music Card', {})).toBe(true);
  expect(isSingleCard('Light & Music & Sentiment Card', {})).toBe(false);
  expect(isSingleCard('Bouquet', { cover_inside_extra: ['Bouquet'] })).toBe(true);
  expect(isSingleCard('Loooooong Card', { cover_inside_exempt: ['Loooooong Card'] })).toBe(false);
});

it(`[py:${T}test_cover_inside_exemptions]`, async () => {
  // Vi 2026-11-27: some product lines never use Cover/Inside; older Lovepop Cards describe the cover in prose.
  const chk = await newChecker({ cover_inside_exempt: ['Loooooong Card'], cover_inside_old_exempt: ['Lovepop Card'], old_sku_max: 5000 });
  expect(result(chk, prod(OLD_STYLE, 'Loooooong Card'), D_COVER_INSIDE).status).toBe('SKIPPED');
  const old = { ...prod(OLD_STYLE), sku: 'LP4283' };
  const next = { ...prod(OLD_STYLE), sku: 'LP9338' };
  expect(result(chk, old, D_COVER_INSIDE).status).toBe('SKIPPED');
  expect(result(chk, next, D_COVER_INSIDE).status).toBe('MANUAL');
  expect(result(chk, { ...prod(OLD_STYLE, 'Suncatcher Card'), sku: 'LP2000' }, D_COVER_INSIDE).status).toBe('MANUAL');
});

it(`[py:${T}test_loooooong_card_uses_front_line]`, async () => {
  // Vi 2026-11-27: Loooooong Cards describe the card text in a 'Front:' line instead of Cover/Inside.
  const chk = await newChecker({ front_required: ['Loooooong Card'] });
  const text = 'Front: Merry Christmas\nThis expandable pop-up card unfolds into a magical holiday scene of Santa and his reindeer.';
  let r = result(chk, prod(text, 'Loooooong Card'), D_COVER_INSIDE);
  expect(r.status).toBe('PASS');
  expect(r.site_value).toBe('Front: Merry Christmas');
  r = result(chk, prod(OLD_STYLE, 'Loooooong Card'), D_COVER_INSIDE);
  expect(r.status).toBe('MANUAL');
  expect(r.reason).toBe("No 'Front:' line in the description");
  expect((await mod()).productParagraph(text, 12)!.startsWith('This expandable')).toBe(true);
});

it(`[py:${T}test_spelling_flags_real_typos]`, async () => {
  const r = result(await checker(), prod('Hope your season is merry, bright, and only MIDLY unhinged. A wonderful scenerio.'), D_SPELLING);
  expect(r.status).toBe('MANUAL');
  expect(r.detail.words).toEqual(['MIDLY', 'scenerio']);
});

it(`[py:${T}test_spelling_ignores_names_wordplay_contractions_and_whitelist]`, async () => {
  const text = "The Grinch isn't purr-fect but SOOOOOO cute among pinecones at Lovepop; it doesn't matter. " +
    'Visit https://www.lovepop.com/snuggleton for more.';
  expect(result(await checker(), prod(text), D_SPELLING).status).toBe('PASS');
});

it(`[py:${T}test_skipped_configuration]`, async () => {
  expect(new Set((await checker()).check(prod(LP5809, 'Subscription Pack')).map((r) => r.status))).toEqual(new Set(['SKIPPED']));
});
