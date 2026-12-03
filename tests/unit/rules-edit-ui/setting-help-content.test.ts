// The ⓘ help of a main field (plan 261202-2229 phase 06) reads the same key space as the rules-file guide: every main key
// is a real field of the schema and has `short` / `what` / `example` / `ifWrong` in both languages, free of forbidden words.
// Fields outside the main list have no ⓘ (the guide still explains them).
import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { fieldMeaningKey, HELP_KEYS, HELP_TOKENS, helpKeyOf, MEANING_KEYS } from '@/components/features/guide-rule-file/field-meaning-keys';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

type Help = Record<string, Record<string, string>>;
const helpOf = (catalog: unknown) => (catalog as { guideRuleFile: { fieldHelp: Help } }).guideRuleFile.fieldHelp;
const PARTS = ['short', 'what', 'example', 'ifWrong'];
const FORBIDDEN = /python|1:1|\.bat\b|cửa sổ đen|black window/i;

describe('setting help content', () => {
  it('every main key is a key of the guide and has all four parts in vi and en, and nothing is left over', () => {
    for (const [name, catalog] of [['vi', vi], ['en', en]] as const) {
      const help = helpOf(catalog);
      expect(Object.keys(help).sort(), name).toEqual([...HELP_KEYS].sort());
      for (const key of HELP_KEYS) {
        expect(MEANING_KEYS, key).toContain(key);
        for (const part of PARTS) {
          const text = help[key]?.[part];
          expect(text && text.trim().length > 0, `${name} ${key}.${part}`).toBe(true);
          expect(FORBIDDEN.test(text!), `${name} ${key}.${part}`).toBe(false);
        }
      }
    }
  });

  it('a main field path finds its key; a list row, a decision part and a minor field have no ⓘ', () => {
    expect(helpKeyOf('configuration')).toBe('configuration');
    expect(helpKeyOf('price.method')).toBe('method');
    expect(helpKeyOf('price.prices.non_license')).toBe('nonLicense');
    expect(helpKeyOf('name.patterns')).toBe('patterns');
    expect(helpKeyOf('name.pattern_set')).toBe('patternSet');
    expect(helpKeyOf('description.cover_inside')).toBe('coverInside');
    expect(helpKeyOf('old_sku_max')).toBe('oldSkuMax');
    expect(helpKeyOf('occasions[].keywords')).toBe('keywords');
    expect(helpKeyOf('name.patterns[]')).toBeNull();
    expect(helpKeyOf('price.decision.note')).toBeNull();
    expect(fieldMeaningKey('occasions[].google')).not.toBeNull();
    expect(helpKeyOf('occasions[].google')).toBeNull();
  });

  it('a price cell repeated in a table row has no ⓘ (no copy of it under every pack, bundle or variant row)', () => {
    expect(helpKeyOf('price.packs[].non_license')).toBeNull();
    expect(helpKeyOf('price.card_bouquet_bundles[].license')).toBeNull();
    expect(helpKeyOf('price.title_variants[].prices.license')).toBeNull();
    expect(helpKeyOf('price.some_map.*.non_license')).toBeNull();
    expect(helpKeyOf('price.variants.new.license')).toBe('license'); // two fixed cells, not a repeating row
  });

  it('every part formats through next-intl with the stand-ins in vi and en, and both languages use the same placeholders', () => {
    const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
      const t = createTranslator({ locale, messages: catalog, namespace: 'guideRuleFile.fieldHelp' } as never) as unknown as (key: string, values?: Record<string, string>) => string;
      for (const key of HELP_KEYS) {
        for (const part of PARTS) expect(() => t(`${key}.${part}`, HELP_TOKENS), `${locale} ${key}.${part}`).not.toThrow();
        expect(holes(helpOf(catalog)[key]!.short!), `${locale} ${key}.short has no placeholder (it is shown without values)`).toEqual([]);
      }
    }
    for (const key of HELP_KEYS) {
      for (const part of PARTS) expect(holes(helpOf(vi)[key]![part]!), key + '.' + part).toEqual(holes(helpOf(en)[key]![part]!));
    }
  });
});
