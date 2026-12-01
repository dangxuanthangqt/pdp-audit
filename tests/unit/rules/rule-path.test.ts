// History paths are stored for good (rule_changes.path), so the grammar is pinned here: keys joined by `.`, keyed list
// elements `[k=v,k2=v2]`, word-list elements `[=word]`, plain list elements `[n]`; escapes `\\`, and inside brackets
// `\]`, `\,`, `\=`; in a key `\.`, `\[`, `\]` (map keys such as `by_variant_keyword` may hold any character).
import { describe, expect, it } from 'vitest';
import { formatRulePath, parseRulePath, RulePathError, type RulePathSegment } from '@/lib/rules/history/rule-path';

const roundTrip = (segments: RulePathSegment[]) => {
  const text = formatRulePath(segments);
  expect(parseRulePath(text)).toEqual(segments);
  expect(formatRulePath(parseRulePath(text))).toBe(text);
  return text;
};

describe('formatRulePath / parseRulePath', () => {
  it('the whole unit is the empty path', () => {
    expect(roundTrip([])).toBe('');
  });

  it('nested keys and a plain list index', () => {
    expect(roundTrip([{ key: 'price' }, { key: 'prices' }, { key: 'non_license' }])).toBe('price.prices.non_license');
    expect(roundTrip([{ key: 'seasons' }, { key: 'range' }, { index: 1 }])).toBe('seasons.range[1]');
  });

  it('keyed list elements, one or two key fields, numbers as text', () => {
    expect(roundTrip([{ key: 'price' }, { key: 'packs' }, { match: [['size', '3'], ['subtype', 'light_up']] }, { key: 'license' }])).toBe(
      'price.packs[size=3,subtype=light_up].license',
    );
    expect(roundTrip([{ key: 'manual_prices' }, { match: [['license', 'non_license'], ['price', '26']] }])).toBe(
      'manual_prices[license=non_license,price=26]',
    );
  });

  it.each([
    ['St. Patrick’s Day', 'occasions[occasion=St. Patrick’s Day].keywords[=st-patrick]'],
    ['Divorce/Breakup', 'occasions[occasion=Divorce/Breakup].keywords[=st-patrick]'],
    ['Bar/Bat Mitzvah', 'occasions[occasion=Bar/Bat Mitzvah].keywords[=st-patrick]'],
  ])('keeps "%s" as is inside brackets (. / ’ are not escaped)', (occasion, want) => {
    expect(roundTrip([{ key: 'occasions' }, { match: [['occasion', occasion]] }, { key: 'keywords' }, { value: 'st-patrick' }])).toBe(want);
  });

  it('word-list elements by value, braces and dashes kept: {n}-Pack', () => {
    expect(roundTrip([{ key: 'pattern_sets' }, { key: 'pack' }, { key: 'patterns' }, { value: '{name} Notecards ({n}-Pack)' }])).toBe(
      'pattern_sets.pack.patterns[={name} Notecards ({n}-Pack)]',
    );
    expect(roundTrip([{ key: 'excluded' }, { value: '' }])).toBe('excluded[=]');
  });

  it('escapes \\ ] , = inside brackets: a]b,c=d\\e', () => {
    expect(roundTrip([{ key: 'brand_words' }, { value: 'a]b,c=d\\e' }])).toBe('brand_words[=a\\]b\\,c\\=d\\\\e]');
    expect(roundTrip([{ key: 'recipients' }, { match: [['recipient', 'Mr. = Mrs, [x]']] }])).toBe('recipients[recipient=Mr. \\= Mrs\\, [x\\]]');
  });

  it('escapes \\ . [ ] in a key (a map key may hold any character)', () => {
    expect(roundTrip([{ key: 'by_variant_keyword' }, { key: 'v1.2 [big]' }, { key: 'license' }])).toBe(
      'by_variant_keyword.v1\\.2 \\[big\\].license',
    );
    expect(roundTrip([{ key: 'variants' }, { key: 'back\\slash' }])).toBe('variants.back\\\\slash');
    expect(roundTrip([{ key: '12_day' }])).toBe('12_day');
  });

  it('refuses what it cannot format unambiguously', () => {
    expect(() => formatRulePath([{ key: '' }])).toThrow(RulePathError);
    expect(() => formatRulePath([{ index: -1 }])).toThrow(RulePathError);
    expect(() => formatRulePath([{ index: 1.5 }])).toThrow(RulePathError);
    expect(() => formatRulePath([{ match: [] }])).toThrow(RulePathError);
    expect(() => formatRulePath([{ match: [['', 'x']] }])).toThrow(RulePathError);
  });

  it.each([
    ['a..b', /empty key/],
    ['.a', /empty key/],
    ['a.', /empty key/],
    ['a[1', /unclosed/],
    ['a[01]', /expected/],
    ['a[x]', /expected/],
    ['a[=x=y]', /second "="/],
    ['a[k=v,=w]', /empty key/],
    ['a[]', /expected/],
    ['a\\q', /bad escape/],
    ['a\\', /bad escape/],
    ['a]', /unexpected "]"/],
    ['a[1]b', /expected "\." or "\["/],
  ])('refuses the malformed path %s', (text, why) => {
    expect(() => parseRulePath(text)).toThrow(RulePathError);
    expect(() => parseRulePath(text)).toThrow(why);
  });
});
