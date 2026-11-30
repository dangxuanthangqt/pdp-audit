// Port of tests/test_naming.py pre-checks and N1 patterns (docs/business-rules/NAMING_RULES.md).
import { expect, it } from 'vitest';
import { FAIL, MANUAL, NO_REFERENCE, PASS, SKIPPED, type CheckStatus } from '@/lib/checks/model';
import { N_ODOO, N_PACK, N_PATTERN, NAME_ITEMS } from '@/lib/domain/check-items';
import { withPytestIds } from '../../helpers/pytest-ids';
import { namingModule, prod, run } from './naming-test-setup';

const T = 'tests/test_naming.py::';

// ---------------------------------------------------------------- pre-checks
it(`[py:${T}test_skip_configuration]`, async () => {
  const rs = await run(prod('Anything', { cfg: 'Subscription Pack' }));
  expect(new Set(Object.keys(rs))).toEqual(new Set(NAME_ITEMS));
  for (const r of Object.values(rs)) expect(r.status).toBe(SKIPPED);
});

it(`[py:${T}test_not_in_odoo]`, async () => {
  const p = prod('Happy Birthday Cake Pop-Up Card');
  p.odoo = null;
  const rs = await run(p);
  expect(rs[N_PATTERN]!.status).toBe(MANUAL);
  expect(rs[N_ODOO]!.status).toBe(SKIPPED);
  expect(rs[N_PACK]!.status).toBe(PASS); // title-only checks still run
});

// ---------------------------------------------------------------- N1
it(`[py:${T}test_pattern_basics]`, async () => {
  const { compilePattern } = await namingModule();
  expect(compilePattern('{name} Sentiment Set[ for {recipient}]').test('Cake Pop-Up Card and Sentiment Set for Mom')).toBe(true);
  expect(compilePattern('{name} Sentiment Set[ for {recipient}]').test('Cake Pop-Up Card and Sentiment Set')).toBe(true);
  expect(compilePattern('{name} Pop-Up Card').test(' Pop-Up Card')).toBe(false); // {name} must be non-empty
});

it.each(withPytestIds(`${T}test_pattern`, [
  ["'Warm Winter Wishes' Holiday Penguin Plushpop Card", 'Plushpop Card', PASS],
  ['Holiday Penguin Pop-Up Card', 'Plushpop Card', FAIL], // config from Odoo, not from the title
  ['Purple Lilacs Pop-up Card', 'Lovepop Card', FAIL], // exact match, case included
  ['Nativity Loooooong Card™ (Expands to 2 feet)', 'Loooooong Card', PASS],
  ['Nativity Loooooong Card™ (Expands to 18 inches)', 'Loooooong Card', PASS],
  ['Holiday Cardinal Ornament Card', 'Ornament Card', PASS], // generic form passes N1
  ['Anything At All', 'Assorted Pack', PASS],
  ['Christmas Favorites 12-Pack', 'Lovepop Card Pack', PASS],
  ['Delicate Floral Basket Paperpop Card®', 'Paperpop Card', FAIL],
  // Vi 2026-11-13: colon after the brand, size suffix
  ['Stickerpop™: Monarch Butterfly (5-Pack)', 'Stickerpop', PASS],
  ['Stickerpop™: Garden Favorites (Assorted 5-Pack)', 'Stickerpop', PASS],
  ['Stickerpop™ Monarch Butterfly', 'Stickerpop', FAIL],
  ['Playpop Card™: Easter Eggs', 'Playpop Card', PASS],
  ['Playpop Explorers™: The Cheer Squad (1 of 6)', 'Playpop Explorers', PASS],
  ['Halloween Assorted Cards Kids Classroom 8-Pack', 'Playpop Explorers', PASS],
  ['Frosted Floral Little Blooms (Notecard 5-Pack)', 'Little Blooms', PASS],
  ['Frosted Floral Little Blooms', 'Little Blooms', FAIL],
] as [string, string, CheckStatus][]))('%s', async (_id, title, cfg, status) => {
  expect((await run(prod(title, { cfg })))[N_PATTERN]!.status).toBe(status);
});

it.each(withPytestIds(`${T}test_pattern_fail_reason`, [
  // Vi 2026-11-13: say exactly what is wrong
  ['Holiday Penguin Pop-Up Card', 'Plushpop Card',
    "Plushpop Card titles should end with 'Plushpop Card', but this one ends with 'Pop-Up Card'"],
  ['Christmas Magic Slicegami Ornament Pack', 'Ornament Pack',
    "Ornament Pack titles should end with '3-Pack' (any pack size), but this one ends with 'Pack'"],
  ['12 Days of Christmas Pack 2025', 'Lovepop Card Pack',
    "Lovepop Card Pack titles should end with '3-Pack' (any pack size), but this one ends with '2025'"],
  ['Woodland Wonder Christmas Box Set (Assorted 12-pack): Paperpop® Card', 'Paperpop Card Pack',
    "Wrong capitalization: '12-pack' should be '12-Pack'"],
  ['Purple Lilacs Pop-up Card', 'Lovepop Card', "Wrong capitalization: 'Pop-up' should be 'Pop-Up'"],
  ['Christmas Favorites 12 Pack', 'Lovepop Card Pack', "Missing hyphen: write '12-Pack', not '12 Pack'"],
  ['Delicate Floral Basket Paperpop Card®', 'Paperpop Card',
    "® in the wrong place or missing: the title should end with 'Paperpop® Card', but it ends with 'Paperpop Card®'"],
  ['Stickerpop™ Monarch Butterfly', 'Stickerpop',
    "Stickerpop titles should start with 'Stickerpop™:', but this one starts with 'Stickerpop™'"],
] as const))('%s', async (_id, title, cfg, reason) => {
  expect((await run(prod(title, { cfg })))[N_PATTERN]!.reason.startsWith(reason)).toBe(true);
});

it(`[py:${T}test_pattern_unknown_configuration]`, async () => {
  expect((await run(prod('X Card', { cfg: 'Brand New Line' })))[N_PATTERN]!.status).toBe(NO_REFERENCE);
});
