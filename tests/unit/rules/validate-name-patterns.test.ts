// A title pattern the checker cannot compile (a `[` without its `]`, a `]` without its `[`) used to pass every
// validator and then throw while NameChecker is built: every scan and impact job failed for every product. The
// validator compiles each pattern the way the checker does (compilePattern) and blocks the change. Everything goes
// through validateRuleSet / validateUnitChange, so the file import and the edit form are covered by the same check.
import { describe, expect, it } from 'vitest';
import { compilePattern } from '@/lib/checks/naming';
import type { RuleIssue } from '@/lib/rules/rule-issue';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import { validateUnitChange } from '@/lib/rules/standard/validate-unit-change';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { entryOf, partialFile, realFileJson, realModel, realRuleSet } from '../rules-edit/rules-edit-fixtures';
import { baseModel, issueLine, pt, realCatalog } from './validation-base-fixture';

const invalid = (issues: readonly RuleIssue[]) => issues.filter((i) => i.code === 'NAME_PATTERN_INVALID');

describe('NAME_PATTERN_INVALID', () => {
  it.each([
    ['an unbalanced [', '{name} [Card'],
    ['an unbalanced ] (an unmatched ")" in the regex)', '{name} Card]'],
  ])('%s: the checker really cannot compile it, and the product type is blocked', (_n, pattern) => {
    expect(() => compilePattern(pattern)).toThrow();
    const m = baseModel();
    pt(m.data, 'Wreaths').name = { patterns: ['{name} Wreath', pattern] };
    expect(invalid(validateRuleSet(m)).map(issueLine)).toEqual([
      `error NAME_PATTERN_INVALID product-types/wreaths › name.patterns[=${pattern.replaceAll(']', '\\]')}]: the title pattern ${JSON.stringify(pattern)} cannot be compiled: "[" and "]" must come in pairs`,
    ]);
  });

  it('a valid pattern, a lone ")" and a lone "(" are fine (the checker escapes them)', () => {
    for (const pattern of ['{name} Card', '{name} [Card]', '[{name}] Card', '{name} [a [b]]', '{name} Card)', '{name} (Card']) {
      expect(() => compilePattern(pattern), pattern).not.toThrow();
      const m = baseModel();
      pt(m.data, 'Wreaths').name = { patterns: [pattern] };
      expect(invalid(validateRuleSet(m)), pattern).toEqual([]);
    }
  });

  it('a pattern of a shared pattern set is checked once, at shared/naming (not at every product type that uses it)', () => {
    const m = baseModel();
    m.data.shared.naming.pattern_sets!.pack!.patterns.push('{name} Pack]');
    pt(m.data, 'Little Blooms').name = { pattern_set: 'pack' };
    expect(invalid(validateRuleSet(m)).map(issueLine)).toEqual([
      'error NAME_PATTERN_INVALID shared/naming › pattern_sets.pack.patterns[={name} Pack\\]]: the title pattern "{name} Pack]" cannot be compiled: "[" and "]" must come in pairs',
    ]);
  });

  it('validateUnitChange returns it for the edited product type and for an edited shared/naming (the edit and import paths)', () => {
    const m = baseModel();
    const candidate = { ...structuredClone(pt(m.data, 'Wreaths')), name: { patterns: ['{name} [Wreath'] } };
    expect(invalid(validateUnitChange(m, 'product-types/wreaths', candidate)).map((i) => i.unit)).toEqual(['product-types/wreaths']);
    const naming = structuredClone(m.data.shared.naming);
    naming.pattern_sets!.bundle!.patterns = ['{name} Bundle]'];
    expect(invalid(validateUnitChange(m, 'shared/naming', naming)).map((i) => i.path)).toEqual(['pattern_sets.bundle.patterns[={name} Bundle\\]]']);
  });

  it('every pattern of the 72 seed product types and of the seed pattern sets compiles and passes the validator', () => {
    const seed = readRulesSeed();
    if ('issues' in seed) throw new Error('seed unreadable');
    const patterns = [
      ...seed.data.productTypes.flatMap((p) => p.name?.patterns ?? []),
      ...Object.values(seed.data.shared.naming.pattern_sets ?? {}).flatMap((s) => s.patterns),
    ];
    expect(seed.data.productTypes).toHaveLength(72);
    expect(patterns.length).toBeGreaterThan(40);
    for (const p of patterns) expect(() => compilePattern(p), p).not.toThrow();
    expect(invalid(validateRuleSet({ catalog: realCatalog(), data: seed.data }))).toEqual([]);
  });
});

describe('NAME_PATTERN_INVALID through prepareRuleChange (the one pipeline of the file import and the edit form)', () => {
  const real = () => realRuleSet();
  const codes = (r: { blocking: readonly { code: string; unit: string }[] }) => r.blocking.map((i) => `${i.code} ${i.unit}`);

  it('a file with a bad pattern cannot be applied; the same file with the pattern fixed can', () => {
    const file = realFileJson();
    const entry = entryOf(file, 'product-types/wreaths');
    entry.value.name = { patterns: ['{name} [Wreath'] };
    const bad = prepareRuleChange(real(), { kind: 'file', text: partialFile([entry]), fileName: 'rules.json' });
    expect([codes(bad), bad.canApply]).toEqual([['NAME_PATTERN_INVALID product-types/wreaths'], false]);
    entry.value.name = { patterns: ['{name} [Wreath]'] };
    expect(prepareRuleChange(real(), { kind: 'file', text: partialFile([entry]), fileName: 'rules.json' }).canApply).toBe(true);
  });

  it('a unit edit with a bad pattern is blocked the same way', () => {
    const wreaths = { ...structuredClone(realModel().productTypes.find((p) => p.configuration === 'Wreaths')!), name: { patterns: ['{name} Wreath]'] } };
    const res = prepareRuleChange(real(), { kind: 'unit', unit: 'product-types/wreaths', value: wreaths });
    expect([codes(res), res.canApply]).toEqual([['NAME_PATTERN_INVALID product-types/wreaths'], false]);
  });
});

describe('NAME_PATTERN_TOO_COMPLEX (at most 3 {name} / {recipient} per pattern)', () => {
  const tooComplex = (issues: readonly RuleIssue[]) => issues.filter((i) => i.code === 'NAME_PATTERN_TOO_COMPLEX');
  const withPattern = (pattern: string) => {
    const m = baseModel();
    pt(m.data, 'Wreaths').name = { patterns: [pattern] };
    return m;
  };
  /** Four free parts: one over the limit. */
  const SLOW = '{name} a {name} b {recipient} c {name}';

  it('3 free parts pass; the 4th is blocked, with the pattern in the message and the maximum stated', () => {
    expect(tooComplex(validateRuleSet(withPattern('{name} a {name} b {recipient}')))).toEqual([]);
    expect(tooComplex(validateRuleSet(withPattern('{n} {name} {name} {recipient} {n}')))).toEqual([]); // {n} is a number, not a free part
    const issues = tooComplex(validateRuleSet(withPattern(SLOW)));
    expect(issues.map(issueLine)).toEqual([
      `error NAME_PATTERN_TOO_COMPLEX product-types/wreaths › name.patterns[=${SLOW}]: the title pattern ${JSON.stringify(SLOW)} has 4 free parts ({name} or {recipient}); at most 3 are allowed`,
    ]);
    expect(issues[0]!.severity).toBe('error');
  });

  it('tokens inside an optional [ … ] part count too', () => {
    const pattern = '{name} a [{name} b [{recipient} c]] {name}';
    expect(() => compilePattern(pattern)).not.toThrow();
    expect(tooComplex(validateRuleSet(withPattern(pattern))).map((i) => i.path)).toEqual([`name.patterns[=${pattern.replaceAll(']', '\\]')}]`]);
    expect(tooComplex(validateRuleSet(withPattern('{name} a [{name} b [{recipient} c]]')))).toEqual([]);
  });

  it('a pattern of a shared set is checked once at shared/naming', () => {
    const m = baseModel();
    m.data.shared.naming.pattern_sets!.pack!.patterns.push(SLOW);
    pt(m.data, 'Little Blooms').name = { pattern_set: 'pack' };
    expect(tooComplex(validateRuleSet(m)).map((i) => `${i.unit} ${i.path}`)).toEqual([`shared/naming pattern_sets.pack.patterns[=${SLOW}]`]);
  });

  it('blocks through prepareRuleChange for an edit and for a file; through validateUnitChange for one unit', () => {
    const wreaths = { ...structuredClone(realModel().productTypes.find((p) => p.configuration === 'Wreaths')!), name: { patterns: [SLOW] } };
    const edit = prepareRuleChange(realRuleSet(), { kind: 'unit', unit: 'product-types/wreaths', value: wreaths });
    expect([edit.blocking.map((i) => i.code), edit.canApply]).toEqual([['NAME_PATTERN_TOO_COMPLEX'], false]);
    const file = realFileJson();
    const entry = entryOf(file, 'product-types/wreaths');
    entry.value.name = { patterns: [SLOW] };
    const imported = prepareRuleChange(realRuleSet(), { kind: 'file', text: partialFile([entry]), fileName: 'rules.json' });
    expect([imported.blocking.map((i) => i.code), imported.canApply]).toEqual([['NAME_PATTERN_TOO_COMPLEX'], false]);
    expect(tooComplex(validateUnitChange(baseModel(), 'product-types/wreaths', wreaths))).toHaveLength(1);
  });

  it('every one of the 72 seed profiles and the seed sets still passes (the most any has is 2)', () => {
    const seed = readRulesSeed();
    if ('issues' in seed) throw new Error('seed unreadable');
    const counts = [
      ...seed.data.productTypes.flatMap((p) => p.name?.patterns ?? []),
      ...Object.values(seed.data.shared.naming.pattern_sets ?? {}).flatMap((s) => s.patterns),
    ].map((p) => (p.match(/\{name\}|\{recipient\}/g) ?? []).length);
    expect(Math.max(...counts)).toBe(2);
    expect(tooComplex(validateRuleSet({ catalog: realCatalog(), data: seed.data }))).toEqual([]);
  });
});
