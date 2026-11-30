// Parity of the regexes the checkers build at run time: same Python source text, same matches as the Python
// functions (fixtures/dynamic-regex-cases.json from export-dynamic-regex-cases.py; license_regex and compile_pattern
// cases from pycompat-cases.json). A tie between equally long names is Python set order, so any tied name is accepted.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { licenseRegex, licenseRegexSource } from '@/lib/checks/naming/license';
import { compilePatternSource, wordRx, wordRxSource } from '@/lib/checks/naming/pattern';
import { trademark } from '@/lib/checks/naming/trademark-format';
import { PriceChecker } from '@/lib/checks/price';
import { priceSignals, titleLicensePattern } from '@/lib/checks/price/price-signals';
import { occasionOf, occasionPattern } from '@/lib/checks/price/wreath-nesting';
import { pyFinditer, pyMatch } from '@/lib/py-compat/regex-match';
import { PY_RE } from '@/lib/py-compat/unicode-regex';
import { loadNamingRules, loadPriceRules } from '@/lib/rules/rule-sets';
import { readGoldenJson } from '../helpers/golden-fixtures';

interface Cases {
  occasion: { names: string[]; patterns: Record<string, string>; flags: number; cases: { title: string; result: string | null; longest_matches: string[] }[] };
  signals: { names: string[]; patterns: Record<string, string>; cases: { title: string; status: string; reason: string; longest_matches: string[] }[] };
  trademark: { title: string; status: string; reason: string; rule_text: string }[];
  word_rx: { probes: string[]; words: { word: string; pattern: string; match: string[]; match_ignorecase: string[] }[] };
}
const cases = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'dynamic-regex-cases.json'), 'utf8')) as Cases;
const [RETAIL, BUNDLES, SETTINGS] = loadPriceRules();
const checker = (opts: ConstructorParameters<typeof PriceChecker>[4]) => new PriceChecker(RETAIL, BUNDLES, SETTINGS, () => undefined, opts);

describe('price.py:458 occasion regex (\\b<name>\\b, re.I)', () => {
  const c = checker({ occasionNames: cases.occasion.names });
  it('builds the Python pattern for every occasion name', () => {
    for (const o of cases.occasion.names) expect(occasionPattern(o)).toBe(cases.occasion.patterns[o]);
    expect(cases.occasion.flags & PY_RE.IGNORECASE).toBe(PY_RE.IGNORECASE);
  });
  it.each(cases.occasion.cases.map((k) => [k.title, k] as const))('%s', (_t, k) => {
    const got = occasionOf(c, { handle: 'h', title: k.title, odoo: null }, { occasion: null });
    if (k.longest_matches.length > 1) expect(k.longest_matches).toContain(got);
    else expect(got).toBe(k.result);
  });
});

describe('price.py:665 title license regex (\\b<name>\\s*[™®])', () => {
  const c = checker({ licenseNames: cases.signals.names });
  it('builds the Python pattern for every license name', () => {
    for (const n of cases.signals.names) expect(titleLicensePattern(n)).toBe(cases.signals.patterns[n]);
  });
  it.each(cases.signals.cases.map((k) => [k.title, k] as const))('%s', (_t, k) => {
    const r = priceSignals(c, { handle: 'h', title: k.title, metafields: {}, description_text: '', odoo: null }, { license_name: null }, null);
    expect(r.status).toBe(k.status);
    const accepted = k.longest_matches.length > 1
      ? k.longest_matches.map((n) => `License flag mismatch: title mentions '${n}™' but Odoo x_taxonomy_license is empty`)
      : [k.reason];
    expect(accepted).toContain(r.reason);
  });
});

describe('naming.py:224 license_regex', () => {
  type LicenseCase = { license: string; pattern: string; flags: number; ignore_case: boolean; hyphen_boundary: boolean; probes: Record<string, unknown[]> };
  const lr = readGoldenJson<{ rules: { license_regex: LicenseCase[]; compile_pattern: { rule_pattern: string; regex: string }[] } }>('pycompat-cases.json').rules;
  it.each(lr.license_regex.map((k, i) => [`${i} ${k.license} ic=${k.ignore_case} hb=${k.hyphen_boundary}`, k] as const))('%s', (_n, k) => {
    expect(licenseRegexSource(k.license, k.hyphen_boundary)).toBe(k.pattern);
    expect(k.flags & PY_RE.IGNORECASE ? true : false).toBe(k.ignore_case);
    const rx = licenseRegex(k.license, k.ignore_case, k.hyphen_boundary);
    for (const [probe, want] of Object.entries(k.probes)) {
      expect(pyFinditer(rx, probe).map((m) => [m.start, m.end, m.text, m.groups[0] ?? null, m.groups[1] ?? null]), probe).toEqual(want);
    }
  });
  it.each(lr.compile_pattern.map((k) => [k.rule_pattern, k] as const))('naming.py:80 compile_pattern %s', (_p, k) => {
    expect(compilePatternSource(k.rule_pattern)).toBe(k.regex);
  });
});

describe('naming.py:309 trademark regex', () => {
  const trademarks = loadNamingRules().trademarks ?? {};
  it.each(cases.trademark.map((k) => [k.title, k] as const))('%s', (_t, k) => {
    const r = trademark(trademarks, k.title);
    expect([r.status, r.reason, r.rule_text]).toEqual([k.status, k.reason, k.rule_text]);
  });
});

describe('naming.py:107 _word_rx', () => {
  it.each(cases.word_rx.words.map((k) => [k.word, k] as const))('%s', (_w, k) => {
    expect(wordRxSource(k.word)).toBe(k.pattern);
    expect(cases.word_rx.probes.filter((p) => pyMatch(wordRx(k.word), p))).toEqual(k.match);
    expect(cases.word_rx.probes.filter((p) => pyMatch(wordRx(k.word, PY_RE.IGNORECASE), p))).toEqual(k.match_ignorecase);
  });
});
