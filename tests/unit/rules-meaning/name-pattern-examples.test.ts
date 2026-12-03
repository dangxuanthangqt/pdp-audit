// The table of symbols in the ⓘ of a name pattern (plan 261202-2229 phase 10): every example it shows must come out the way
// the name checker really decides it. The titles are matched the way the checker's own N1 step does it (pyStrip, then
// compilePattern + pyMatch with the same flags, lib/checks/naming/index.ts), not with a copy of its rule, so the table cannot
// drift from the checker.
import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { HELP_TOKENS, helpKeyOf } from '@/components/features/guide-rule-file/field-meaning-keys';
import { compilePattern } from '@/lib/checks/naming/pattern';
import { pyMatch } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

const SYMBOLS = ['name', 'number', 'optional'] as const;
type Get = (key: string, values?: Record<string, string>) => string;
const translator = (locale: 'vi' | 'en', catalog: unknown) =>
  createTranslator({ locale, messages: catalog, namespace: 'guideRuleFile.fieldHelp.patterns.symbols' } as never) as unknown as Get;
const matches = (pattern: string, title: string) => pyMatch(compilePattern(pattern), pyStrip(title)) !== null;

describe('the symbols table of a name pattern', () => {
  for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
    const t = translator(locale, catalog);

    it.each(SYMBOLS)(`${locale}: the examples of the "%s" symbol are decided by the checker as the table says`, (symbol) => {
      const pattern = t(`${symbol}.pattern`, HELP_TOKENS);
      expect(matches(pattern, t(`${symbol}.yes`)), `${pattern} should match "${t(`${symbol}.yes`)}"`).toBe(true);
      expect(matches(pattern, t(`${symbol}.no`)), `${pattern} should not match "${t(`${symbol}.no`)}"`).toBe(false);
      expect(t(`${symbol}.means`).trim().length, `${symbol}.means`).toBeGreaterThan(0); // formats with no values: it holds no placeholder
    });

    it(`${locale}: the part in square brackets may be left out, but its space must sit inside the brackets`, () => {
      const pattern = t('optional.pattern', HELP_TOKENS);
      expect(matches(pattern, t('optional.yesAlso'))).toBe(true);
      // The space outside the brackets stays required: the same title no longer matches (what the last sentence of `means` warns of).
      expect(matches(pattern.replace('[ for', ' [for'), t('optional.yesAlso'))).toBe(false);
    });

    it(`${locale}: each symbol is shown as it is typed, and the table has its title and both labels`, () => {
      expect(t('name.symbol', HELP_TOKENS)).toBe('{name}');
      expect(t('number.symbol', HELP_TOKENS)).toBe('{n}');
      expect(t('optional.symbol', HELP_TOKENS)).toBe('[ ]');
      for (const key of ['title', 'yesLabel', 'noLabel']) expect(t(key).trim().length, key).toBeGreaterThan(0);
    });
  }

  it('the two languages show the same patterns and the same example titles (only the explanations differ)', () => {
    const [tv, te] = [translator('vi', vi), translator('en', en)];
    const parts = (symbol: (typeof SYMBOLS)[number]) => ['pattern', 'yes', 'no', ...(symbol === 'optional' ? ['yesAlso'] : [])];
    for (const symbol of SYMBOLS) {
      for (const part of parts(symbol)) expect(tv(`${symbol}.${part}`, HELP_TOKENS), `${symbol}.${part}`).toBe(te(`${symbol}.${part}`, HELP_TOKENS));
    }
  });

  it('both fields that take name patterns (a product type\'s own, a shared set\'s) open this popover', () => {
    expect(helpKeyOf('name.patterns')).toBe('patterns');
    expect(helpKeyOf('pattern_sets.*.patterns')).toBe('patterns');
  });
});
