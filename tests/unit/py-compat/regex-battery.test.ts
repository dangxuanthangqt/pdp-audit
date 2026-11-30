import { describe, expect, it } from 'vitest';
import { normQuotes, normQuotesPrice } from '@/lib/py-compat/quotes';
import { pyFindall, pyFinditer, pyFullmatch, pyMatch, pySearch, pySub } from '@/lib/py-compat/regex-match';
import { pyReEscape, pyRegex, uWordBoundary } from '@/lib/py-compat/unicode-regex';
import { readGoldenJson } from '../../helpers/golden-fixtures';

type Hit = [number, number, string, ...(string | null)[]];
interface PatternCase {
  file: string;
  line: number;
  literal: string | null;
  flags_value?: number;
  groups?: number;
  matches: Record<string, Hit[]> | null;
}
interface Rules {
  compile_pattern: { rule_pattern: string; regex: string; flags: number }[];
  rule_patterns_vs_titles: { rule_pattern: string; matches: Record<string, boolean> }[];
  license_regex: { license: string; pattern: string; flags: number; probes: Record<string, Hit[]> }[];
  re_escape: { input: string; escaped: string }[];
  norm: { input: string; norm_quotes: string }[];
}

const cases = readGoldenJson<{ regex_battery: { inputs: string[]; patterns: PatternCase[] }; rules: Rules }>('pycompat-cases.json');
const { inputs, patterns } = cases.regex_battery;
const fixed = patterns.filter((p) => p.literal !== null && p.flags_value !== undefined && p.matches !== null);
const hits = (rx: RegExp, s: string): Hit[] =>
  pyFinditer(rx, s).slice(0, 20).map((m) => [m.start, m.end, m.text, ...m.groups] as Hit);

describe('every static regex of the Python tool on the text battery (pycompat-cases.json regex_battery)', () => {
  // 72 calls: 11 build the pattern at run time and 4 take their flags from a variable; those are covered by the
  // `rules` section (compile_pattern, license_regex) below.
  it('covers all static patterns', () => expect(fixed.length).toBe(57));

  it.each(fixed.map((p) => [`${p.file}:${p.line} ${p.literal}`, p] as const))('%s', (_n, p) => {
    const rx = pyRegex(p.literal!, p.flags_value);
    inputs.forEach((s, i) => expect(hits(rx, s), `input #${i} ${JSON.stringify(s)}`).toEqual(p.matches![String(i)] ?? []));
  });
});

describe('rule-built regexes (pycompat-cases.json rules)', () => {
  const titles = inputs.filter((t) => t);
  const compiled = new Map(cases.rules.compile_pattern.map((c) => [c.rule_pattern, pyRegex(c.regex, c.flags)]));

  it.each(cases.rules.rule_patterns_vs_titles.map((c) => [c.rule_pattern, c] as const))('compile_pattern %s', (_p, c) => {
    const rx = compiled.get(c.rule_pattern)!;
    titles.forEach((t, i) => expect(pyMatch(rx, t) !== null, `title ${JSON.stringify(t)}`).toBe(c.matches[String(i)] ?? false));
  });

  it.each(cases.rules.license_regex.map((c, i) => [`${i} ${c.license}`, c] as const))('license_regex %s', (_l, c) => {
    const rx = pyRegex(c.pattern, c.flags);
    for (const [probe, want] of Object.entries(c.probes)) {
      expect(pyFinditer(rx, probe).map((m) => [m.start, m.end, m.text, m.groups[0] ?? null, m.groups[1] ?? null]), probe).toEqual(want);
    }
  });

  it.each(cases.rules.re_escape.map((c) => [JSON.stringify(c.input), c] as const))('re.escape(%s)', (_i, c) => {
    expect(pyReEscape(c.input)).toBe(c.escaped);
  });

  it.each(cases.rules.norm.map((c) => [JSON.stringify(c.input), c] as const))('naming norm_quotes(%s)', (_i, c) => {
    expect(normQuotes(c.input)).toBe(c.norm_quotes);
  });

  it('price.py norm_quotes keeps the no-break space', () => {
    expect(normQuotesPrice('Mother’s\u00a0Day “x”')).toBe('Mother\'s\u00a0Day "x"');
    expect(normQuotes('Mother’s\u00a0Day')).toBe("Mother's Day");
    expect(normQuotesPrice(null)).toBe('');
  });
});

describe('Python re call semantics', () => {
  it('search / match / fullmatch / findall / sub', () => {
    expect(pySearch(pyRegex('\\d+'), 'LP١٢ 5')?.text).toBe('١٢');
    expect(pyMatch(pyRegex('\\d+'), 'x12')).toBeNull();
    expect(pyFullmatch(pyRegex('(\\w+) (\\w{3}) (\\w{3})'), '2nd sun may')?.groups).toEqual(['2nd', 'sun', 'may']);
    expect(pyFullmatch(pyRegex('\\w{3}'), 'suns')).toBeNull();
    expect(pyFindall(pyRegex('[a-z0-9]+'), 'Valentine’s day-2')).toEqual(['alentine', 's', 'day', '2']);
    expect(pyFindall(pyRegex('(a)(b)?'), 'a ab')).toEqual([['a', ''], ['a', 'b']]);
    expect(pySub(pyRegex('([?&])width=\\d+&?'), '\\1', 'x.jpg?v=1&width=240')).toBe('x.jpg?v=1&');
    expect(pySub(pyRegex('\\s+'), '_', ' a \u3000 b ', 1)).toBe('_a \u3000 b ');
    expect(pySub(pyRegex('\\s+'), '_', ' a \u3000 b \x1c')).toBe('_a_b_');
    expect(pySub(pyRegex('x*'), '-', 'abxd')).toBe('-a-b--d-');
  });

  it('$ matches before a final newline and \\b is Unicode-aware', () => {
    expect(pySearch(pyRegex("n't$", 2), "don't\n")?.start).toBe(2);
    expect(new RegExp(`${uWordBoundary}é`, 'v').test('café')).toBe(false);
    expect(pyFinditer(pyRegex('\\bUp\\b'), 'Pop-Up Up').map((m) => m.start)).toEqual([4, 7]);
  });

  it('rejects syntax it does not translate', () => {
    expect(() => pyRegex('(?x)a b')).toThrow(SyntaxError);
    expect(() => pyRegex('\\N{DASH}')).toThrow(SyntaxError);
  });
});
