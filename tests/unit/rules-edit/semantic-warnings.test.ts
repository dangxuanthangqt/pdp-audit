// Warnings by meaning (plan 261202-2229 phase 11): a value that is allowed but probably a slip. Three of them, only on what the
// change touched, never blocking (apply reads `canApply`), and none on rules that were not changed (importing the real rules
// file as it is must say nothing new). The pure function is proved on hand-made differences; prepareRuleChange proves the wiring.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { issueSentenceKey } from '@/lib/rules/edit/issue-sentence-keys';
import { semanticWarnings } from '@/lib/rules/edit/semantic/semantic-warnings';
import type { UnitDiff } from '@/lib/rules/edit/rule-change-diff';
import { SEMANTIC_KEYWORD_SHORT, SEMANTIC_PRICE_JUMP, SEMANTIC_THRESHOLD_JUMP, type RuleIssue } from '@/lib/rules/rule-issue';
import { realFileText, realModel, realRuleSet } from './rules-edit-fixtures';

const CARD = 'product-types/lovepop-card';
const diff = (unit: string, leaves: UnitDiff['leaves'], kind: UnitDiff['kind'] = 'product-type'): UnitDiff[] => [{ unit, kind, change: 'changed', leaves }];
const codes = (issues: readonly RuleIssue[]) => issues.map((i) => `${i.code} ${i.unit} › ${i.path}`);
const semantic = (issues: readonly RuleIssue[]) => issues.filter((i) => i.code.startsWith('SEMANTIC_'));

describe('SEMANTIC_PRICE_JUMP', () => {
  it.each([
    ['more than half up', 15, 150],
    ['more than half down', 15, 5],
    ['set to zero', 15, 0],
  ])('%s (%s → %s)', (_name, from, to) => {
    const out = semanticWarnings(diff(CARD, [{ path: 'price.prices.license', old: from, new: to }]));
    expect(codes(out)).toEqual([`${SEMANTIC_PRICE_JUMP} ${CARD} › price.prices.license`]);
    expect(out[0]).toMatchObject({ severity: 'warning', message: expect.stringContaining(`${from}`) });
  });

  it.each([
    ['a small change', 15, 16],
    ['exactly half', 20, 30],
    ['a price made "not sold"', 15, 'not-sold'],
    ['a price removed', 15, undefined],
  ])('says nothing for %s', (_name, from, to) => {
    expect(semanticWarnings(diff(CARD, [{ path: 'price.prices.non_license', old: from, new: to }]))).toEqual([]);
  });

  it('a new price is only suspect when it is zero; an old / new pair is checked part by part; other numbers are left alone', () => {
    expect(semanticWarnings(diff(CARD, [{ path: 'price.prices.license', old: undefined, new: 40 }]))).toEqual([]);
    expect(codes(semanticWarnings(diff(CARD, [{ path: 'price.prices.license', old: undefined, new: 0 }])))).toHaveLength(1);
    expect(codes(semanticWarnings(diff(CARD, [{ path: 'price.prices.non_license', old: { old: 10, new: 12 }, new: { old: 10, new: 120 } }])))).toHaveLength(1);
    expect(codes(semanticWarnings(diff(CARD, [{ path: 'price.prices.non_license.new', old: 12, new: 120 }])))).toHaveLength(1);
    expect(semanticWarnings(diff(CARD, [{ path: 'price.packs[size=3].size', old: 3, new: 30 }]))).toEqual([]);
    expect(semanticWarnings(diff(CARD, [{ path: 'audited', old: true, new: false }]))).toEqual([]);
  });

  it('a unit added or removed as a whole says nothing', () => {
    expect(semanticWarnings([{ unit: CARD, kind: 'product-type', change: 'added', leaves: [{ path: '', old: undefined, new: { price: { prices: { license: 0 } } } }] }])).toEqual([]);
  });
});

describe('SEMANTIC_THRESHOLD_JUMP', () => {
  const leaf = (path: string, from: unknown, to: unknown) => diff('shared/thresholds', [{ path, old: from, new: to }], 'thresholds');
  it('more than half either way is said, with the field; half or less is not', () => {
    expect(codes(semanticWarnings(leaf('old_sku_max', 5000, 12000)))).toEqual([`${SEMANTIC_THRESHOLD_JUMP} shared/thresholds › old_sku_max`]);
    expect(codes(semanticWarnings(leaf('min_paragraph_words', 12, 4)))).toHaveLength(1);
    expect(semanticWarnings(leaf('old_sku_max', 5000, 5500))).toEqual([]);
    expect(semanticWarnings(leaf('wreath_new_min', 5000, 7500))).toEqual([]);
    expect(semanticWarnings(leaf('min_paragraph_words', 12, undefined))).toEqual([]);
  });
});

describe('SEMANTIC_KEYWORD_SHORT', () => {
  const seasons = (path: string, to: unknown, from: unknown = undefined) => diff('shared/seasons', [{ path, old: from, new: to }], 'seasons');
  it('a keyword of 3 letters or fewer that was just added is said, wherever it lands', () => {
    const at = (out: readonly RuleIssue[]) => codes(out);
    expect(at(semanticWarnings(seasons('occasions[occasion=Easter].keywords[=egg]', 'egg')))).toEqual([`${SEMANTIC_KEYWORD_SHORT} shared/seasons › occasions[occasion=Easter].keywords[=egg]`]);
    expect(at(semanticWarnings(seasons('occasions[occasion=Easter].exclude_keywords[=ab]', 'ab')))).toHaveLength(1);
    expect(at(semanticWarnings(seasons('occasions[occasion=Easter].exclude_keywords', ['toy', 'bunny'])))).toHaveLength(1); // a whole new list: only "toy" is short
    expect(at(semanticWarnings(seasons('occasions[occasion=Mother\'s Day]', { occasion: 'Mother\'s Day', keywords: ['mom', 'mothers day'] })))).toHaveLength(1);
    expect(at(semanticWarnings(diff('shared/title-keywords', [{ path: 'title_edge_cases[keyword=ab]', old: undefined, new: { keyword: 'ab', reason: 'x' } }], 'title-keywords')))).toHaveLength(1);
    expect(at(semanticWarnings(diff(CARD, [{ path: 'price.title_variants[keyword=ab]', old: undefined, new: { keyword: 'ab', name: 'ab', prices: {} } }])))).toHaveLength(1);
  });

  it('says nothing for a longer keyword, for a keyword already there, or for a keyword removed', () => {
    expect(semanticWarnings(seasons('occasions[occasion=Easter].keywords[=eggs]', 'eggs'))).toEqual([]);
    expect(semanticWarnings(seasons('occasions[occasion=Easter].exclude_keywords', ['toy', 'bunny'], ['toy']))).toEqual([]);
    expect(semanticWarnings(seasons('occasions[occasion=Easter].keywords[=egg]', undefined, 'egg'))).toEqual([]);
    expect(semanticWarnings(seasons('occasions[occasion=Easter].keywords[=  ]', '  '))).toEqual([]);
  });
});

describe('what the review found: shapes of the real difference', () => {
  const seasons = (leaves: UnitDiff['leaves']) => diff('shared/seasons', leaves, 'seasons');
  const EASTER = 'occasions[occasion=Easter]';
  const decided = { value: 'ab', decision: { decided_by: 'Vi', source: 's', decided_on: '2026-12-03' } };

  it('a keyword written with its decision ({ value, decision }) counts like a plain one; moving words between the two forms adds none', () => {
    expect(codes(semanticWarnings(seasons([{ path: `${EASTER}.keywords[=ab]`, old: undefined, new: decided }])))).toHaveLength(1);
    expect(semanticWarnings(seasons([{ path: `${EASTER}.keywords`, old: ['ab', 'eggs'], new: [decided, 'eggs'] }]))).toEqual([]);
    expect(codes(semanticWarnings(seasons([{ path: `${EASTER}.keywords`, old: [decided], new: ['ab', 'cd'] }])))).toHaveLength(1); // only "cd" is new
  });

  it('a note on the decision of a keyword is not read as a keyword', () => {
    expect(semanticWarnings(seasons([{ path: `${EASTER}.keywords[=ab].decision.note`, old: undefined, new: 'ok' }]))).toEqual([]);
  });

  it('an element whose key was edited (removed + added) does not re-flag the short keywords it already had', () => {
    const before = { occasion: 'Eid', keywords: ['eid', 'feast'] };
    const after = { occasion: 'Eid al-Fitr', keywords: ['eid', 'feast'] };
    expect(semanticWarnings(seasons([
      { path: 'occasions[occasion=Eid]', old: before, new: undefined },
      { path: 'occasions[occasion=Eid al-Fitr]', old: undefined, new: after },
    ]))).toEqual([]);
    // a short keyword that is really new in the renamed element is still said
    expect(codes(semanticWarnings(seasons([
      { path: 'occasions[occasion=Eid]', old: before, new: undefined },
      { path: 'occasions[occasion=Eid al-Fitr]', old: undefined, new: { ...after, keywords: ['eid', 'feast', 'id'] } },
    ])))).toHaveLength(1);
  });

  it('a price element that is added (a new pack, a re-keyed one) is judged for 0, and only for 0', () => {
    const pack = (price: number) => diff(CARD, [{ path: 'price.packs[size=6]', old: undefined, new: { name: 'Six', size: 6, non_license: price, license: 20 } }]);
    expect(codes(semanticWarnings(pack(0)))).toEqual([`${SEMANTIC_PRICE_JUMP} ${CARD} › price.packs[size=6]`]);
    expect(semanticWarnings(pack(40))).toEqual([]);
    const variant = (price: number) => diff(CARD, [{ path: 'price.title_variants[keyword=Disney]', old: undefined, new: { keyword: 'Disney', name: 'Disney', prices: { non_license: price } } }]);
    expect(codes(semanticWarnings(variant(0)))).toHaveLength(1);
    expect(semanticWarnings(variant(17))).toEqual([]);
  });

  it('a price made 0 from "unknown" is said; a number turned into an old / new pair is compared part by part', () => {
    expect(codes(semanticWarnings(diff(CARD, [{ path: 'price.prices.license', old: 'unknown', new: 0 }])))).toHaveLength(1);
    expect(semanticWarnings(diff(CARD, [{ path: 'price.prices.license', old: 'not-sold', new: 17 }]))).toEqual([]);
    expect(codes(semanticWarnings(diff(CARD, [{ path: 'price.prices.non_license', old: 15, new: { old: 15, new: 500 } }])))).toHaveLength(1);
    expect(semanticWarnings(diff(CARD, [{ path: 'price.prices.non_license', old: 15, new: { old: 15, new: 16 } }]))).toEqual([]);
  });
});

describe('through prepareRuleChange', () => {
  const unit = (key: string, value: unknown) => prepareRuleChange(realRuleSet(), { kind: 'unit', unit: key, value });
  const card = () => {
    const c = structuredClone(realModel().productTypes.find((p) => p.configuration === 'Lovepop Card')!);
    if (c.price?.method !== 'fixed') throw new Error('Lovepop Card is a fixed price');
    return c as typeof c & { price: { method: 'fixed'; prices: { license?: unknown } } };
  };

  it('an edit of a price tenfold: the warning comes back with the other warnings, nothing blocks, and it has a sentence', () => {
    const c = card();
    c.price.prices.license = 150;
    const res = unit(CARD, c);
    expect(codes(semantic(res.warnings))).toEqual([`${SEMANTIC_PRICE_JUMP} ${CARD} › price.prices.license`]);
    expect([res.blocking, res.canApply]).toEqual([[], true]);
    expect(issueSentenceKey(semantic(res.warnings)[0]!).key).toBe(`ruleIssues.${SEMANTIC_PRICE_JUMP}`);
  });

  it('a small edit says nothing', () => {
    const c = card();
    c.price.prices.license = 16;
    expect(semantic(unit(CARD, c).warnings)).toEqual([]);
  });

  it('a threshold and a short keyword, edited in their own units', () => {
    const thresholds = realModel().shared.thresholds;
    thresholds.old_sku_max = 99999;
    expect(codes(semantic(unit('shared/thresholds', thresholds).warnings))).toEqual([`${SEMANTIC_THRESHOLD_JUMP} shared/thresholds › old_sku_max`]);
    const seasonsUnit = structuredClone(realModel().shared.seasons);
    seasonsUnit.occasions.find((o) => o.keywords?.length)!.keywords!.push('ab');
    expect(semantic(unit('shared/seasons', seasonsUnit).warnings).map((i) => i.code)).toEqual([SEMANTIC_KEYWORD_SHORT]);
  });

  it('a change that blocks gets no semantic warning (the person has the blocking issue to fix first)', () => {
    const c = card();
    c.price.prices.license = 150;
    const res = unit(CARD, { ...c, group: 'cards' });
    expect(res.blocking.length).toBeGreaterThan(0);
    expect(semantic(res.warnings)).toEqual([]);
  });

  it('importing the real rules file as it is adds no semantic warning (nothing in it changed)', () => {
    const res = prepareRuleChange(realRuleSet(), { kind: 'file', text: realFileText(), fileName: 'rules.json' });
    expect(res.diff).toEqual([]); // nothing changed, so nothing is judged: the claim holds because of the difference, not the rules
    expect(semantic(res.warnings)).toEqual([]);
    expect(res.canApply).toBe(true);
  });

  it('renaming an occasion that carries short keywords of its own (the real rules have eid, mom, dad) says nothing about them', () => {
    const edited = structuredClone(realModel().shared.seasons);
    const occasion = edited.occasions.find((o) => o.keywords?.some((w) => (typeof w === 'string' ? w : w.value).length <= 3))!;
    occasion.occasion = `${occasion.occasion} (renamed)`;
    const res = unit('shared/seasons', edited);
    expect(res.diff[0]!.leaves.length).toBeGreaterThan(1); // removed + added, not a plain edit
    expect(semantic(res.warnings)).toEqual([]);
  });
});
