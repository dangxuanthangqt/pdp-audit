// The words of /guide/rule-file that can be wrong without any test noticing, pinned (vi and en):
//   1. which lists are order-dependent and which are order-free (list-order.ts, read from the checkers), named in the text
//      and real field names of the schema;
//   2. every `<code>` that shows a value is valid JSON as a reader would type it: a text value with its quotes, a number
//      without, `null`/`true`/`false` as they are; only a bare name (a field, a path, a unit) may go without quotes;
//   3. the values the schema or the app defines (Cover/Inside choices, the scope, the two empty prices…) are never shown bare.
import { describe, expect, it } from 'vitest';
import { ORDER_FREE, ORDER_MATTERS } from '@/components/features/guide-rule-file/list-order';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { COVER_INSIDE } from '@/lib/rules/standard/schemas-product-type';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

type Tree = { [key: string]: string | Tree };
const flat = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([k, v]): [string, string][] => (typeof v === 'string' ? [[`${prefix}${k}`, v]] : flat(v, `${prefix}${k}.`)));
const catalogs = [['vi', vi], ['en', en]] as const;
const texts = (catalog: typeof vi | typeof en) => flat((catalog as unknown as { guideRuleFile: Tree }).guideRuleFile);
const codesOf = (message: string): string[] => [...message.matchAll(/<code>(.*?)<\/code>/g)].map((m) => m[1]!);
const get = (catalog: typeof vi | typeof en, key: string) => texts(catalog).find(([k]) => k === key)![1];

const BARE_NAME = /^[A-Za-z_][\w.\-/[\]*]*$/;
const isJson = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};
/** A placeholder of the message (`{parent}`), a bare name, or text a JSON parser reads. */
const isShownRight = (code: string): boolean => /^\{\w+\}$/.test(code) || code === '*' || BARE_NAME.test(code) || isJson(code);

const SHOWN_AS_VALUES = [...COVER_INSIDE, 'partial', 'full', 'pass_all', 'not-sold', 'unknown', 'MANUAL', 'NO_REFERENCE', 'pdp-audit-rules'];
const fieldNames = new Set(RULE_UNIT_KINDS.flatMap((k) => formFieldDescriptors(k).map((d) => d.path.replace(/\[\]$/, '').split('.').pop()!)));

describe('guide text: order-dependent lists', () => {
  it.each(catalogs)('%s: the text names exactly the lists of list-order.ts, order-dependent in one sentence and order-free in the other', (_name, catalog) => {
    expect(codesOf(get(catalog, 'structure.order.matters')).sort()).toEqual([...ORDER_MATTERS].sort());
    expect(codesOf(get(catalog, 'structure.order.free')).sort()).toEqual([...ORDER_FREE].sort());
  });

  it('every list named is a field of the schema, and no list is both', () => {
    for (const name of [...ORDER_MATTERS, ...ORDER_FREE]) expect(fieldNames.has(name), name).toBe(true);
    expect(ORDER_MATTERS.filter((n) => (ORDER_FREE as readonly string[]).includes(n))).toEqual([]);
  });

  it.each(catalogs)('%s: the field sentences of the lists the checkers read in order say so', (_name, catalog) => {
    const order = /\b(higher up|from the top|removed one after)\b|ở trên|từ trên xuống/;
    for (const key of ['field.titleVariants', 'field.titleEdgeCases', 'field.languagePrefixes', 'field.packs']) expect(get(catalog, key), key).toMatch(order);
  });
});

describe('guide text: what is shown to be typed is valid JSON', () => {
  it.each(catalogs)('%s: every <code> is a bare name, a placeholder or valid JSON', (_name, catalog) => {
    const wrong = texts(catalog).flatMap(([key, message]) => codesOf(message).filter((c) => !isShownRight(c)).map((c) => `${key}: ${c}`));
    expect(wrong).toEqual([]);
  });

  it.each(catalogs)('%s: a value of the schema is never shown bare (a text value has its quotes)', (_name, catalog) => {
    const bare = texts(catalog).flatMap(([key, message]) => codesOf(message).filter((c) => SHOWN_AS_VALUES.includes(c)).map((c) => `${key}: ${c}`));
    expect(bare).toEqual([]);
  });

  it.each(catalogs)('%s: the two empty prices are told with their quotes everywhere the text tells how to write them', (_name, catalog) => {
    for (const key of ['field.nonLicense', 'price.intro', 'mistakes.item.price-written-as-text.fix', 'table.type.price', 'table.type.amount']) {
      expect(codesOf(get(catalog, key)), key).toEqual(expect.arrayContaining(['"not-sold"', '"unknown"']));
    }
  });

  it('the checker itself: a bare date, a bare word with spaces and a number in quotes are told apart', () => {
    expect(isShownRight('12-25')).toBe(false);
    expect(isShownRight('"12-25"')).toBe(true);
    expect(isShownRight('4th thu nov')).toBe(false);
    expect(isShownRight('12.99')).toBe(true);
    expect(isShownRight('"12.99"')).toBe(true);
    expect(isShownRight('null')).toBe(true);
    expect(isShownRight('price.packs[].size')).toBe(true);
  });
});
