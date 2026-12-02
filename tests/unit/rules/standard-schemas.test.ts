import { describe, expect, it } from 'vitest';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { compileStandardRules } from '@/lib/rules/standard/compile-standard-rules';
import { parseProductType, parseSharedUnit, parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import pinned from '../../fixtures/rules-standard/real-configuration-slugs.json';
import { seedRuleModel } from '../../helpers/seed-rule-model';
import { minimalModelInput } from './standard-minimal-fixture';

// The survey reads the old-format objects compiled from the seed (since the cutover there are no original rule files):
// the checkers' input must keep every shape it held at the cutover, and no other.
const compiled = () => compileStandardRules(seedRuleModel());
const loadRetailPricesFile = () => compiled().retailPrices;
const loadNamingRules = () => compiled().namingRules;
const loadBundlePrices = () => compiled().bundlePrices;

const lines = (issues: readonly RuleIssue[]) => issues.map(formatIssue);
const issuesOf = (r: { value: unknown } | { issues: RuleIssue[] }) => ('issues' in r ? r.issues : []);
const card = (over: Record<string, unknown> = {}) => ({
  configuration: 'Lovepop Card',
  group: 'card',
  audited: true,
  price: { method: 'fixed', prices: { non_license: 13, license: 15 } },
  name: { patterns: ['{name} Pop-Up Card'] },
  ...over,
});

describe('product type slug', () => {
  it.each([
    ['Lovepop Card', 'lovepop-card'],
    ['Lovepop & Sentiment Card', 'lovepop-and-sentiment-card'],
    ['Light & Music & Sentiment Card', 'light-and-music-and-sentiment-card'],
    ['Other (Do Not Use)', 'other-do-not-use'],
    ['Service-SAS', 'service-sas'],
    ['  Tri--Fold   Card ', 'tri-fold-card'],
    // Accents fold (NFD); compatibility forms do NOT (no NFKD): ™ ® ² ﬁ and letters without a decomposition drop out.
    ['Café Card', 'cafe-card'],
    ['Pop-Up™ Card', 'pop-up-card'],
    ['Paperpop® Card', 'paperpop-card'],
    ['Card² ﬁne', 'card-ne'],
    ['Đồng Card', 'ong-card'],
    ['北 Card', 'card'],
    ['!!!', ''],
  ])('%s -> %s', (configuration, slug) => expect(productTypeSlug(configuration)).toBe(slug));

  it('keeps the pinned slug of every real configuration (a stored slug never changes)', () => {
    for (const [configuration, slug] of Object.entries(pinned.slugs)) expect(productTypeSlug(configuration), configuration).toBe(slug);
    const names = Object.keys(loadRetailPricesFile().configurations);
    expect(names.sort(), 'a new configuration: check its slug, then pin it').toEqual(Object.keys(pinned.slugs).sort());
    expect(new Set(Object.values(pinned.slugs)).size).toBe(72);
  });
});

describe('the shape survey (phase 02) still covers every shape in the real rules (the seed, compiled)', () => {
  // Combination of keys per configuration, as measured on 2026-12-01. A new combination means the model (and the
  // importer of phase 04) must learn it first: extend the survey table, the schema and this list together.
  const RETAIL = new Set([
    'prices+single_item', 'prices', 'prices+title_variants', 'prices+single_item+title_variants',
    'manual_prices+prices+title_variants', 'variants', 'method:wreath_age+variants', 'allowed+method:nesting',
    'method:mode', 'fixed_by_pack_size+method:mode', 'by_pack_size', 'by_variant_keyword', 'method:pack', 'method:skip',
  ]);
  const NAMING = new Set(['patterns', 'note+patterns', 'rule:pass_all', 'rule:skip']);
  const shape = (o: object) => Object.entries(o).map(([k, v]) => (k === 'method' || k === 'rule' ? `${k}:${v}` : k)).sort().join('+');

  it('retail_prices.yaml', () => {
    for (const [cfg, rule] of Object.entries(loadRetailPricesFile().configurations)) expect(RETAIL, cfg).toContain(shape(rule));
  });
  it('naming_rules.yaml', () => {
    for (const [cfg, rule] of Object.entries(loadNamingRules().configurations)) expect(NAMING, cfg).toContain(shape(rule));
  });
  it('bundle_prices.yaml packs only on pack or mode configurations', () => {
    const retail = loadRetailPricesFile().configurations;
    for (const p of loadBundlePrices().packs ?? []) expect(['pack', 'mode'], p.name).toContain(retail[p.configuration]?.method);
  });
});

describe('parse one unit: value, or issues with the unit key and the path inside it', () => {
  it('parses every unit of the minimal fixture', () => {
    const res = parseStandardRuleData(minimalModelInput());
    expect(issuesOf(res)).toEqual([]);
    if (!('value' in res)) return;
    expect(res.value.productTypes).toHaveLength(24);
    expect(Object.keys(res.value.shared)).toEqual([...SHARED_UNIT_NAMES]);
  });

  it.each<[string, Record<string, unknown>, RegExp]>([
    ['wrong price type', { price: { method: 'fixed', prices: { non_license: 'x' } } }, /^product-types\/lovepop-card › price\.prices\.non_license: expected a price/],
    ['misspelt key', { price: { method: 'fixed', prices: { non_lisence: 13 } } }, /^product-types\/lovepop-card › price\.prices: Unrecognized key: "non_lisence"/],
    ['unknown method', { price: { method: 'mode' } }, /^product-types\/lovepop-card › price\.method: Invalid discriminator value/],
    ['field of another method', { price: { method: 'pack', prices: { non_license: 1 } } }, /^product-types\/lovepop-card › price: Unrecognized key: "prices"/],
    ['pack entry', { price: { method: 'pack', packs: [{ name: 'P', size: 0, non_license: 1, license: 'unknown' }] } }, /^product-types\/lovepop-card › price\.packs\[size=0\]\.size: Too small/],
    ['null instead of a token', { price: { method: 'fixed', prices: { license: null } } }, /^product-types\/lovepop-card › price\.prices\.license: expected a price/],
    ['{old,new} incomplete', { price: { method: 'fixed', prices: { license: { old: 26 } } } }, /^product-types\/lovepop-card › price\.prices\.license\.new: Invalid input/],
    ['two name rules', { name: { patterns: ['{name} Card'], rule: 'pass_all' } }, /^product-types\/lovepop-card › name: exactly one of patterns, pattern_set or rule/],
    ['name rule skip', { name: { rule: 'skip' } }, /^product-types\/lovepop-card › name\.rule: /],
    ['cover_inside', { description: { cover_inside: 'yes' } }, /^product-types\/lovepop-card › description\.cover_inside: /],
    ['group', { group: 'cards' }, /^product-types\/lovepop-card › group: /],
    ['decision date', { decision: { decided_by: 'Vi', decided_on: '2026-13-01', source: 'chat' } }, /^product-types\/lovepop-card › decision\.decided_on: /],
    ['not audited with a price', { audited: false }, /^product-types\/lovepop-card › price: a product type that is not audited has no price/],
    ['empty slug', { configuration: '!!!' }, /^product-types\/\? › configuration: /],
    ['integer-like map key', { price: { method: 'variants', variants: { '12': { non_license: 1 } } } }, /^product-types\/lovepop-card › price\.variants\.12: a key may not be a plain number/],
    ['empty map key', { price: { method: 'by_variant_keyword', by_variant_keyword: { '': { non_license: 1 } } } }, /^product-types\/lovepop-card › price\.by_variant_keyword: a key may not be empty/],
  ])('%s', (_name, over, line) => {
    const got = lines(issuesOf(parseProductType(card(over))));
    expect(got.length, got.join('\n')).toBeGreaterThan(0);
    expect(got[0]).toMatch(line);
  });

  it('uses the unit key the caller knows when the configuration itself is broken', () => {
    expect(lines(issuesOf(parseProductType({ group: 'card' }, 'product-types/from-db-row')))[0]).toMatch(/^product-types\/from-db-row › configuration: /);
    expect(issuesOf(parseProductType('nope'))[0]).toMatchObject({ unit: 'product-types/?', path: '', code: 'UNIT_SCHEMA_INVALID', severity: 'error' });
  });

  it('a word-list entry is a string or { value, decision } (decision required in the object form)', () => {
    const bad = parseSharedUnit('spelling', { brand_words: ['Lovepop', { value: 'Plushpop' }] });
    expect(lines(issuesOf(bad))).toEqual(['shared/spelling › brand_words[=Plushpop].decision: Invalid input: expected object, received undefined']);
    expect(issuesOf(parseSharedUnit('spelling', { brand_words: ['Lovepop', { value: 'Plushpop', decision: { decided_by: 'Vi', source: 'chat' } }] }))).toEqual([]);
  });

  it.each<[string, unknown, string]>([
    ['thresholds', { old_sku_max: 'x' }, 'shared/thresholds › old_sku_max'],
    ['title-keywords', { title_edge_cases: [{ keyword: 'OK Go', status: 'FAIL', reason: 'r' }] }, 'shared/title-keywords › title_edge_cases[keyword=OK Go].status'],
    ['naming', { pattern_sets: { pack: { patterns: [] } } }, 'shared/naming › pattern_sets.pack.patterns'],
    ['naming', { pattern_sets: { '7': { patterns: ['{name}'] } } }, 'shared/naming › pattern_sets.7'],
    ['naming', { trademarks: [{ word: '', form: 'x™' }] }, 'shared/naming › trademarks[word=].word'],
    ['naming', { trademarks: { Paperpop: 'Paperpop®' } }, 'shared/naming › trademarks'],
    ['recipients', { recipients: [{ recipient: 'Dr. Who', words: 'Doctor' }] }, 'shared/recipients › recipients[recipient=Dr. Who].words'],
    ['recipients', { recipients: { 'Any mom': ['Mom'] } }, 'shared/recipients › recipients'],
    ['odoo-columns', { columns: [{ field: 'sku' }] }, 'shared/odoo-columns › columns[field=sku].header'],
    ['seasons', { occasions: [{ occasion: 'Kwanzaa', range: ['12-26'] }] }, 'shared/seasons › occasions[occasion=Kwanzaa].range'],
    ['collection-children', { parents: [{ parent: 'p', children: [{ handle: '' }] }] }, 'shared/collection-children › parents[parent=p].children[handle=].handle'],
  ])('shared/%s: %j', (name, raw, prefix) => {
    const got = lines(issuesOf(parseSharedUnit(name, raw)));
    expect(got.length).toBeGreaterThan(0);
    expect(got[0]!.startsWith(`${prefix}: `), got.join('\n')).toBe(true);
  });

  it('an unknown shared unit name is an issue, not a crash', () => {
    expect(lines(issuesOf(parseSharedUnit('prices', {})))).toEqual([
      `shared/prices: unknown shared unit; expected one of ${SHARED_UNIT_NAMES.join(', ')}`,
    ]);
  });

  it('every shared unit accepts its empty value (a model with nothing configured)', () => {
    const empty: Record<string, unknown> = { 'odoo-columns': { columns: [] }, seasons: { occasions: [] }, 'collection-children': { parents: [] } };
    for (const name of SHARED_UNIT_NAMES) expect(issuesOf(parseSharedUnit(name, empty[name] ?? {})), name).toEqual([]);
  });

  it('the whole model: collects issues of every unit and names a missing shared unit', () => {
    const input = minimalModelInput();
    delete (input.shared as Record<string, unknown>).seasons;
    (input.productTypes as unknown[]).push(card({ configuration: 'Bad', group: 'x' }));
    expect(lines(issuesOf(parseStandardRuleData(input)))).toEqual([
      'product-types/bad › group: Invalid option: expected one of "card"|"sentiment-set"|"floral"|"sized"|"pack-bundle"|"not-audited"|"ungrouped"',
      'shared/seasons: missing shared unit',
    ]);
    expect(lines(issuesOf(parseStandardRuleData({ productTypes: {}, shared: [] })))).toEqual([
      'product-types: expected a list of product types',
      'shared: expected an object of shared units',
    ]);
  });
});
