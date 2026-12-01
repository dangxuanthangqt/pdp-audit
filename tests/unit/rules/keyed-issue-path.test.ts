// keyedIssuePath (phase 05 review W1): an issue points at a field with the history's path grammar (rule-path.ts), so
// an issue path and a `rule_changes.path` name the same field the same way and survive a reorder. A list element is
// named by its natural key (or its word) when that key is present and unique among its siblings, else by index; keys
// are escaped, so a map key holding `.` reads back whole.
import { describe, expect, it } from 'vitest';
import { keyedIssuePath } from '@/lib/rules/history/keyed-issue-path';
import { parseRulePath } from '@/lib/rules/history/rule-path';
import { formatIssue } from '@/lib/rules/rule-issue';
import { parseProductType, parseSharedUnit } from '@/lib/rules/standard/parse-standard-units';

const seasons = {
  occasions: [
    { occasion: 'Christmas', fixed: '12-25' },
    { occasion: 'Kwanzaa', range: ['12-26', '01-01'] },
  ],
  excluded: ['Birthday', { value: 'Love', decision: { decided_by: 'Vi', source: 'chat' } }],
};
const packs = [
  { name: 'A', size: 3, subtype: 'music_lights' },
  { name: 'B', size: 3, subtype: 'light_up' },
  { name: 'C', size: 5 },
];

describe('keyedIssuePath', () => {
  it('names elements of keyed lists by their key fields, and word lists by the word', () => {
    expect(keyedIssuePath(seasons, ['occasions', 1, 'range', 0])).toBe('occasions[occasion=Kwanzaa].range[0]');
    expect(keyedIssuePath(seasons, ['excluded', 1])).toBe('excluded[=Love]');
    expect(keyedIssuePath({ price: { packs } }, ['price', 'packs', 1, 'size'])).toBe('price.packs[size=3,subtype=light_up].size');
    expect(keyedIssuePath({ price: { packs } }, ['price', 'packs', 2])).toBe('price.packs[size=5]');
    const recipients = { recipients: [{ recipient: 'Any mom', words: ['Mom', 'Mother'] }] };
    expect(keyedIssuePath(recipients, ['recipients', 0, 'words', 1])).toBe('recipients[recipient=Any mom].words[=Mother]');
    expect(keyedIssuePath({ brand_words: ['Lovepop', { value: 'Plushpop', decision: {} }] }, ['brand_words', 1])).toBe('brand_words[=Plushpop]');
  });

  it('falls back to the index when the key repeats, is missing, or the value is not there', () => {
    const twice = { price: { packs: [{ size: 3 }, { size: 3 }, { size: 5 }] } };
    expect(keyedIssuePath(twice, ['price', 'packs', 1, 'size'])).toBe('price.packs[1].size');
    expect(keyedIssuePath(twice, ['price', 'packs', 2])).toBe('price.packs[size=5]');
    expect(keyedIssuePath({ words: ['a', 'b', 'a'] }, ['words', 2])).toBe('words[2]');
    expect(keyedIssuePath({ occasions: ['Christmas'] }, ['occasions', 0])).toBe('occasions[0]');
    expect(keyedIssuePath(undefined, ['price', 'packs', 1, 'size'])).toBe('price.packs[1].size');
    expect(keyedIssuePath(seasons, [])).toBe('');
  });

  it('escapes keys: a map key holding "." or "[" reads back whole', () => {
    const value = { price: { by_variant_keyword: { 'Dr. Who [UK]': { license: 'x' } } } };
    const path = keyedIssuePath(value, ['price', 'by_variant_keyword', 'Dr. Who [UK]', 'license']);
    expect(path).toBe('price.by_variant_keyword.Dr\\. Who \\[UK\\].license');
    expect(parseRulePath(path)).toEqual([{ key: 'price' }, { key: 'by_variant_keyword' }, { key: 'Dr. Who [UK]' }, { key: 'license' }]);
    const occ = keyedIssuePath({ occasions: [{ occasion: 'St. Patrick’s Day' }] }, ['occasions', 0, 'fixed']);
    expect(parseRulePath(occ)).toEqual([{ key: 'occasions' }, { match: [['occasion', 'St. Patrick’s Day']] }, { key: 'fixed' }]);
  });

  it('schema issues of a unit use it (ruleIssuesFromZod with the parsed input)', () => {
    const bad = { ...seasons, occasions: [seasons.occasions[0], { occasion: 'Kwanzaa', range: ['12-26', 1] }] };
    const res = parseSharedUnit('seasons', bad);
    expect('issues' in res && res.issues.map(formatIssue)).toEqual(['shared/seasons › occasions[occasion=Kwanzaa].range[1]: Invalid input: expected string, received number']);
    const pt = { configuration: 'X Card', group: 'card', audited: true, price: { method: 'pack', packs: [{ name: 'P', size: 3, non_license: 'free', license: 1 }] } };
    const res2 = parseProductType(pt);
    expect('issues' in res2 && res2.issues.map(formatIssue)).toEqual([
      'product-types/x-card › price.packs[size=3].non_license: expected a price: a number, "not-sold" or "unknown"',
    ]);
  });
});
