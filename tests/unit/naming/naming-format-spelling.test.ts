// Port of tests/test_naming.py N2 #-Pack, N3 ™/®, N4 formatting, N5 spelling.
import { expect, it } from 'vitest';
import { FAIL, MANUAL, PASS } from '@/lib/checks/model';
import { N_FORMAT, N_PACK, N_SPELLING, N_TRADEMARK } from '@/lib/domain/check-items';
import { withPytestIds } from '../../helpers/pytest-ids';
import { prod, run } from './naming-test-setup';

const T = 'tests/test_naming.py::';

// ---------------------------------------------------------------- N2
it(`[py:${T}test_pack_hyphen]`, async () => {
  const r = (await run(prod('Christmas Favorites 12 Pack', { cfg: 'Lovepop Card Pack' })))[N_PACK]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toContain("use '12-Pack'");
  expect((await run(prod('Notecards (Assorted 4 pack)', { cfg: 'Notecard Pack' })))[N_PACK]!.status).toBe(FAIL);
  expect((await run(prod('Christmas Favorites 12-Pack', { cfg: 'Lovepop Card Pack' })))[N_PACK]!.status).toBe(PASS);
});

// ---------------------------------------------------------------- N3
it.each(withPytestIds(`${T}test_trademark_problems`, [
  ['Heavenly Angel HeartFelt Charm Card', 'Missing ™ after HeartFelt Charm Card'],
  ['Heavenly Angel HeartFelt Charm Card®', 'Wrong symbol after HeartFelt Charm Card'],
  ['Heavenly Angel HeartFelt Charm Card ™', 'Space before the symbol after HeartFelt Charm Card'],
  ['Heavenly Angel HeartFelt Charm Card™™', 'Doubled symbol after HeartFelt Charm Card'],
  ['Delicate Floral Basket Paperpop Card®', 'Missing ® after Paperpop'],
] as const))('%s', async (_id, title, reason) => {
  const r = (await run(prod(title, { cfg: 'HeartFelt Charm Card' })))[N_TRADEMARK]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toContain(reason);
});

it(`[py:${T}test_trademark_ok]`, async () => {
  expect((await run(prod('Heavenly Angel HeartFelt Charm Card™', { cfg: 'HeartFelt Charm Card' })))[N_TRADEMARK]!.status).toBe(PASS);
  expect((await run(prod('Harry Potter ™ Pop-Up Card')))[N_TRADEMARK]!.reason).toBe('Space before ™/®');
});

// ---------------------------------------------------------------- N4
it.each(withPytestIds(`${T}test_format_fail`, [
  ['Christmas Bloom Pop-Up Card  and Sentiment Set', 'Double space'],
  ['Orchid Bouquet and Sentiment Set for Sister\xa0', 'Leading/trailing space'],
  ['Happy Birthday , Friend Pop-Up Card', 'Space before punctuation'],
  ['Happy Birthday.. Pop-Up Card', 'Doubled punctuation'],
  ['Happy (Birthday Pop-Up Card', 'Unmatched ()'],
  ['Hope You Find This “Humerus" Pop-Up Card', 'Unmatched “”'],
] as const))('%s', async (_id, title, reason) => {
  const r = (await run(prod(title)))[N_FORMAT]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toContain(reason);
});

it(`[py:${T}test_capitalization_is_manual_and_skips_small_and_quoted_words]`, async () => {
  const r = (await run(prod('The real MVP Birthday Cat Pop-Up Card')))[N_FORMAT]!;
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toBe("Possible capitalization issue: 'real'");
  // Vi 2026-11-13: is/are/be/this/it/my/you/as/x/de/los may stay lowercase
  for (const t of ['Out of this World Birthday Cat Pop-Up Card', 'Love is the Way Pop-Up Card',
    'Lovepop x ArtLifting - Floral Blue Pop-Up Card', 'Día de los Muertos Marigold Pop-Up Card',
    'Tale as Old as Time Suncatcher Card']) {
    expect((await run(prod(t)))[N_FORMAT]!.status, t).toBe(PASS);
  }
  expect((await run(prod('A Walk in the Park with the Dog Pop-Up Card')))[N_FORMAT]!.status).toBe(PASS);
  expect((await run(prod("'Toadally awesome' Frog Pop-Up Card")))[N_FORMAT]!.status).toBe(PASS); // quoted
  expect((await run(prod('Nativity Loooooong Card™ (Expands to 2 feet)', { cfg: 'Loooooong Card' })))[N_FORMAT]!.status).toBe(PASS);
});

// ---------------------------------------------------------------- N5 (Python skips it without pyspellchecker; the port always has the word list)
it(`[py:${T}test_spelling]`, async () => {
  const r = (await run(prod('Happy Birhtday Cake Pop-Up Card')))[N_SPELLING]!;
  expect(r.status).toBe(MANUAL);
  expect(r.reason).toBe("Possible typo: 'Birhtday'");
  expect((await run(prod('Purr-fect Day You’re Pawsome Pop-Up Card')))[N_SPELLING]!.status).toBe(PASS); // whitelist + contraction
  // license-name words are skipped, other unknown names are reported
  expect((await run(prod('Harry Potter™ Quorblex Express Pop-Up Card')))[N_SPELLING]!.reason).toBe("Possible typo: 'Quorblex'");
  expect((await run(prod("Sh*tter's Full Pop-Up Card")))[N_SPELLING]!.status).toBe(PASS); // censored words skipped
  expect((await run(prod('Monarch Butterfiles Pop-Up Card')))[N_SPELLING]!.status).toBe(MANUAL);
});
