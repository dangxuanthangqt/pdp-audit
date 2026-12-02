// Port of tests/test_naming.py N6 recipient, N7 license, N8 duplicates, N9 vs Odoo, char_diff.
import { expect, it } from 'vitest';
import { FAIL, MANUAL, PASS, SKIPPED, type CheckStatus } from '@/lib/checks/model';
import { N_DUPLICATE, N_LICENSE, N_ODOO, N_RECIPIENT } from '@/lib/domain/check-items';
import { withPytestIds } from '../../helpers/pytest-ids';
import { namingModule, newNameIndex, prod, run } from './naming-test-setup';

const T = 'tests/test_naming.py::';

// ---------------------------------------------------------------- N6
it.each(withPytestIds(`${T}test_recipient`, [
  ['Cake Pop-Up Card and Sentiment Set for Mom', 'Any mom', PASS],
  ['Cake Pop-Up Card and Sentiment Set for Spanish Mom', 'Any mom', PASS], // language prefix ignored
  ['Cake Pop-Up Card and Sentiment Set for Grandma', 'Grandmother', PASS],
  ['Cake Pop-Up Card and Sentiment Set for Dad', 'Any mom', FAIL],
  ['Cake Pop-Up Card and Sentiment Set for Partner', 'Anyone you love', MANUAL], // generic Odoo recipient
  ['Cake Pop-Up Card and Sentiment Set', 'Any mom', PASS], // "for …" is optional
  ['Cake Pop-Up Card and Sentiment Set for Mom', 'Unknown Label', MANUAL],
  // Vi 2026-11-13: close words accepted, a different person flagged
  ['Cake Pop-Up Card and Sentiment Set for Bestie', 'Friend', PASS],
  ['Cake Pop-Up Card and Sentiment Set for Friend', 'Best friend', PASS],
  ['Cake Pop-Up Card and Sentiment Set for Pop', 'Grandfather', FAIL],
  ['Cake Pop-Up Card and Sentiment Set for Husband', 'Wife', FAIL], // VB12964
] as [string, string, CheckStatus][]))('%s', async (_id, title, recipient, status) => {
  const r = (await run(prod(title, { cfg: 'Lovepop & Sentiment Card', recipient })))[N_RECIPIENT]!;
  expect(r.status).toBe(status);
});

it(`[py:${T}test_recipient_reason_and_scope]`, async () => {
  const r = await run(prod('Cake Pop-Up Card and Sentiment Set for Dad', { cfg: 'Lovepop & Sentiment Card', recipient: 'Any mom' }));
  expect(r[N_RECIPIENT]!.reason).toBe("Title says 'for Dad', Odoo Recipient = Any mom");
  // Since the rules cutover (deviation 17) the reason points at the recipient list on the Rules page, not a YAML file.
  const unknown = await run(prod('Cake Pop-Up Card and Sentiment Set for Mom', { cfg: 'Lovepop & Sentiment Card', recipient: 'Unknown Label' }));
  expect(unknown[N_RECIPIENT]!.reason).toBe("Odoo Recipient 'Unknown Label' is not in the recipient list on the Rules page (Shared settings)");
  expect((await run(prod('Cake Pop-Up Card')))[N_RECIPIENT]!.status).toBe(SKIPPED);
});

// ---------------------------------------------------------------- N7 (Vi 2026-11-13: only a wrong brand/character is an error)
it.each(withPytestIds(`${T}test_license_brand_and_character`, [
  ['Harry Potter™ Hedwig Pop-Up Card', 'Harry Potter', PASS],
  ['Harry Potter Dobby Pop-Up Card', 'Harry Potter', PASS], // ™ variation is fine
  ['Disney and Pixar Monsters Inc. Scream Pop-Up Card', 'Monsters, Inc.', PASS],
  ['National Lampoon’s Christmas Vacation Pop-Up Card', "National Lampoon's Christmas Vacation", PASS],
  ['Hogwarts Express Pop-Up Card', 'Harry Potter', PASS], // wording varies, no other license named
  ["Disney's Mickey and Friends Christmas 5-Pack", 'Mickey Mouse', PASS], // other character, same brand
  ['Star Wars™ Grogu™ Birthday Pop-Up Card', 'The Mandalorian', PASS], // same brand
  ['Star Wars™ Darth Vader™ Pop-Up Card', 'Harry Potter', FAIL], // wrong brand
  ['Zorblax Heroes Swamp Love Pop-Up Card', 'Harry Potter', MANUAL], // other license, brand unknown
  // Vi 2026-11-13: one-word license names that are ordinary words are still checked on licensed products
  ['Wicked Glinda Pop-Up Card', 'Harry Potter', MANUAL], // Wicked: brand unknown
  ['Disney and Pixar Up Balloon Bouquet', 'Harry Potter', FAIL], // Up = Disney ≠ Warner Bros
  ['Hot Air Balloon Pop-Up Card', 'Harry Potter', PASS], // "Up" inside "Pop-Up" is not a hit
  ["Disney's Mickey and Friends Christmas 5-Pack", 'Harry Potter', FAIL], // Mickey and Friends (Disney), not "Friends"
  ["Disney's Mickey & Friends - Festive Cheer Pop-Up Card", 'Mickey and Friends', PASS], // & = and
] as [string, string, CheckStatus][]))('%s', async (_id, title, lic, status) => {
  expect((await run(prod(title, { license: lic })))[N_LICENSE]!.status).toBe(status);
});

it(`[py:${T}test_license_reasons]`, async () => {
  let r = (await run(prod('Star Wars™ Darth Vader™ Pop-Up Card', { license: 'Harry Potter' })))[N_LICENSE]!;
  expect(r.reason).toBe("Title names 'Star Wars' (Star Wars), but the Odoo license is 'Harry Potter' (Warner Bros)");
  r = (await run(prod("Disney's Mickey and Friends Christmas 5-Pack", { license: 'Mickey Mouse' })))[N_LICENSE]!;
  expect(r.reason).toBe("Title uses 'Mickey and Friends' – same brand (Disney), accepted as a variation");
  expect((await run(prod('Cake Pop-Up Card')))[N_LICENSE]!.status).toBe(SKIPPED);
});

it(`[py:${T}test_catalog_index_missing]`, async () => {
  const rs = await run(prod('Cake Pop-Up Card'), await newNameIndex({ ready: false }));
  expect(rs[N_DUPLICATE]!.status).toBe(MANUAL);
});

// ---------------------------------------------------------------- N8
it(`[py:${T}test_duplicates]`, async () => {
  const idx = await newNameIndex();
  idx.add('santa-chimney', 'Santa Down the Chimney Christmas Pop-Up Card', 'LP5809', 13.0);
  idx.add('santa-chimney-1', 'Santa Down the  Chimney christmas Pop-Up Card', 'LP5758', 13.0);
  const r = (await run(prod('Santa Down the Chimney Christmas Pop-Up Card', { handle: 'santa-chimney' }), idx))[N_DUPLICATE]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason).toBe('Another product has exactly the same title: LP5758 · $13 (/products/santa-chimney-1)');
  expect((await run(prod('Unique Pop-Up Card', { handle: 'u' }), idx))[N_DUPLICATE]!.status).toBe(PASS);
});

// ---------------------------------------------------------------- N9
it(`[py:${T}test_odoo_front_end_name]`, async () => {
  expect((await run(prod('Mother’s Day Pop-Up Card', { front_end: "Mother's Day  Pop-Up Card" })))[N_ODOO]!.status).toBe(PASS);
  const r = (await run(prod('Mothers Day Pop-Up Card', { front_end: "Mother's Day Pop-Up Card" })))[N_ODOO]!;
  expect(r.status).toBe(FAIL);
  expect(r.reason.startsWith("Odoo: 'Mother's Day Pop-Up Card', site: 'Mothers Day Pop-Up Card'")).toBe(true);
  expect(r.detail.diff).toContainEqual(['delete', "'", '']);
  expect((await run(prod('X Pop-Up Card', { front_end: '' })))[N_ODOO]!.status).toBe(MANUAL);
});

it(`[py:${T}test_char_diff]`, async () => {
  const { charDiff } = await namingModule();
  expect(charDiff('abc', 'abd')).toEqual([['equal', 'ab', 'ab'], ['replace', 'c', 'd']]);
});
