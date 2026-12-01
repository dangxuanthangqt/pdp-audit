// Leaf diff of two rule values, as the history records it: keyed lists by their natural key, word lists by the word,
// plain lists by index; a list whose keys changed order (order is meaningful: season results, bubble order, pack
// choice) is ONE change of the whole list; map key order is never a change.
import { describe, expect, it } from 'vitest';
import { diffRuleValues } from '@/lib/rules/history/rule-value-diff';

const pack = (size: number, extra: Record<string, unknown> = {}) => ({ name: `${size}-Pack`, size, non_license: 30, license: 'unknown', ...extra });
const occasion = (name: string, keywords: string[] = []) => ({ occasion: name, keywords });

describe('diffRuleValues', () => {
  it('equal values: no change, whatever the key order of objects and maps', () => {
    expect(diffRuleValues({ a: 1, m: { x: { p: 1 }, y: 2 } }, { m: { y: 2, x: { p: 1 } }, a: 1 })).toEqual([]);
  });

  it('map keys named like Object.prototype members are ordinary keys', () => {
    expect(diffRuleValues({ variants: {} }, { variants: { constructor: { license: 1 } } })).toEqual([
      { path: 'variants.constructor', old: undefined, new: { license: 1 } },
    ]);
  });

  it('a changed price is one leaf change', () => {
    const before = { price: { method: 'fixed', prices: { non_license: 13, license: 15 } } };
    const after = { price: { method: 'fixed', prices: { non_license: 14, license: 15 } } };
    expect(diffRuleValues(before, after)).toEqual([{ path: 'price.prices.non_license', old: 13, new: 14 }]);
  });

  it('an added or removed key: the other side is absent (undefined), null stays a value', () => {
    expect(diffRuleValues({ a: 1 }, { a: 1, b: { c: 2 } })).toEqual([{ path: 'b', old: undefined, new: { c: 2 } }]);
    expect(diffRuleValues({ exclude_keywords: null }, {})).toEqual([{ path: 'exclude_keywords', old: null, new: undefined }]);
    expect(diffRuleValues({ a: undefined }, {})).toEqual([]);
  });

  it('a value of another type is one change at that path', () => {
    expect(diffRuleValues({ words: null }, { words: ['x'] })).toEqual([{ path: 'words', old: null, new: ['x'] }]);
  });

  it('a pack inserted in the middle is one change keyed by (size, subtype); later packs do not move', () => {
    const before = { packs: [pack(3), pack(12, { subtype: 'light_up' })] };
    const after = { packs: [pack(3), pack(6), pack(12, { subtype: 'light_up' })] };
    expect(diffRuleValues(before, after)).toEqual([{ path: 'packs[size=6]', old: undefined, new: pack(6), newPosition: 1 }]);
  });

  it('a removed keyed element, and a leaf inside a kept one', () => {
    const before = { packs: [pack(3), pack(12, { subtype: 'light_up' })] };
    const after = { packs: [pack(12, { subtype: 'light_up', license: 41 })] };
    expect(diffRuleValues(before, after)).toEqual([
      { path: 'packs[size=3]', old: pack(3), new: undefined, oldPosition: 0 },
      { path: 'packs[size=12,subtype=light_up].license', old: 'unknown', new: 41 },
    ]);
  });

  it('two occasions swapped: exactly one change of the whole list, no leaf inside it', () => {
    const before = { occasions: [occasion('Easter', ['egg']), occasion('Christmas')] };
    const after = { occasions: [occasion('Christmas'), occasion('Easter', ['bunny'])] };
    expect(diffRuleValues(before, after)).toEqual([{ path: 'occasions', old: before.occasions, new: after.occasions }]);
  });

  it('a word added in the middle of a whitelist: one change keyed by the word', () => {
    expect(diffRuleValues({ brand_words: ['Lovepop', 'Paperpop'] }, { brand_words: ['Lovepop', 'Mooncake', 'Paperpop'] })).toEqual([
      { path: 'brand_words[=Mooncake]', old: undefined, new: 'Mooncake', newPosition: 1 },
    ]);
  });

  it('a word removed from the middle keeps its old position; a change inside a kept element has no position', () => {
    expect(diffRuleValues({ brand_words: ['a', 'b', 'c'] }, { brand_words: ['a', 'c'] })).toEqual([
      { path: 'brand_words[=b]', old: 'b', new: undefined, oldPosition: 1 },
    ]);
    const [inside] = diffRuleValues({ packs: [pack(3)] }, { packs: [pack(3, { license: 40 })] });
    expect(inside).toEqual({ path: 'packs[size=3].license', old: 'unknown', new: 40 });
    expect(Object.keys(inside!)).toEqual(['path', 'old', 'new']);
  });

  it('a word gaining a decision is one change of that word, not a removal and an addition', () => {
    const decision = { decided_by: 'Vi', source: 'chat' };
    expect(diffRuleValues({ excluded: ['Divorce/Breakup'] }, { excluded: [{ value: 'Divorce/Breakup', decision }] })).toEqual([
      { path: 'excluded[=Divorce/Breakup]', old: 'Divorce/Breakup', new: { value: 'Divorce/Breakup', decision } },
    ]);
  });

  it('words swapped, or a word list with a repeated word: one change of the whole list', () => {
    expect(diffRuleValues({ patterns: ['a', 'b'] }, { patterns: ['b', 'a'] })).toEqual([{ path: 'patterns', old: ['a', 'b'], new: ['b', 'a'] }]);
    expect(diffRuleValues({ keywords: ['x', 'x'] }, { keywords: ['x', 'x', 'y'] })).toEqual([
      { path: 'keywords', old: ['x', 'x'], new: ['x', 'x', 'y'] },
    ]);
  });

  it('a keyed list with a repeated key, or an element without its key: one change of the whole list', () => {
    expect(diffRuleValues({ columns: [{ field: 'sku' }, { field: 'sku' }] }, { columns: [{ field: 'sku' }] })).toEqual([
      { path: 'columns', old: [{ field: 'sku' }, { field: 'sku' }], new: [{ field: 'sku' }] },
    ]);
    expect(diffRuleValues({ columns: ['sku'] }, { columns: ['name'] })).toEqual([{ path: 'columns', old: ['sku'], new: ['name'] }]);
  });

  it('a list without a key: same length by index, other length as a whole', () => {
    expect(diffRuleValues({ range: ['12-01', '12-25'] }, { range: ['12-01', '12-26'] })).toEqual([{ path: 'range[1]', old: '12-25', new: '12-26' }]);
    expect(diffRuleValues({ notes: ['a'] }, { notes: ['a', 'b'] })).toEqual([{ path: 'notes', old: ['a'], new: ['a', 'b'] }]);
  });

  it('nested keyed lists and words: paths name every level, keys with . / ’ kept, map keys escaped', () => {
    const before = {
      parents: [{ parent: 'pop-up-christmas-cards', children: [{ handle: 'funny', label: 'Funny' }] }],
      recipients: [{ recipient: 'Dr. Who', words: ['doctor'] }],
      variants: { 'v1.2': { license: 1 } },
    };
    const after = {
      parents: [{ parent: 'pop-up-christmas-cards', children: [{ handle: 'funny', label: null }] }],
      recipients: [{ recipient: 'Dr. Who', words: ['doctor', 'doc'] }],
      variants: { 'v1.2': { license: 2 } },
    };
    expect(diffRuleValues(before, after)).toEqual([
      { path: 'parents[parent=pop-up-christmas-cards].children[handle=funny].label', old: 'Funny', new: null },
      { path: 'recipients[recipient=Dr. Who].words[=doc]', old: undefined, new: 'doc', newPosition: 1 },
      { path: 'variants.v1\\.2.license', old: 1, new: 2 },
    ]);
  });

  it('manual prices keyed by (license, price), bundles by (card, bouquet), trademarks by word', () => {
    const before = {
      manual_prices: [{ license: 'non_license', price: 26, note: 'a' }],
      card_bouquet_bundles: [{ card: 'lovepop', bouquet: 'luxe', non_license: 1 }],
      trademarks: [{ word: 'Paperpop', form: 'Paperpop®' }],
    };
    const after = {
      manual_prices: [{ license: 'non_license', price: 26, note: 'b' }],
      card_bouquet_bundles: [{ card: 'lovepop', bouquet: 'luxe', non_license: 2 }],
      trademarks: [{ word: 'Paperpop', form: 'PAPERPOP®' }],
    };
    expect(diffRuleValues(before, after).map((c) => c.path)).toEqual([
      'manual_prices[license=non_license,price=26].note',
      'card_bouquet_bundles[card=lovepop,bouquet=luxe].non_license',
      'trademarks[word=Paperpop].form',
    ]);
  });
});
