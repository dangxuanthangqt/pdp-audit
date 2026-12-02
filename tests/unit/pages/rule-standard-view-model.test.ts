// View models of /rules and /rules/catalog (plan 261201-1055 phase 07; UI phase 10 renders them) on today's real rules:
// 72 rows, null prices as label KEYS, exactly one PRICE-REF-* rule per audited product type, every link pointing at an
// anchor that exists, issues on the right cell, pure filters, the rules state as data (stale keeps the data), and no
// interface sentence (Vietnamese) in the view-model code.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalogView } from '@/components/features/rules-reports/rule-catalog-view-model';
import { productTypesView, filterProductTypes, parseProductTypeFilter } from '@/components/features/rules-reports/rule-standard-view-model';
import { rulesStateOf } from '@/components/features/rules-reports/rules-page-state';
import { sharedUnitsView } from '@/components/features/rules-reports/shared-units-view-model';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { RULES_EMPTY, RULES_STALE, WHOLE_RULES_UNIT, type RuleIssue } from '@/lib/rules/rule-issue';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { brokenProfileSource, importedModel } from '../../fixtures/rules-standard/broken-unit';

const real = () => loadAllRules();
const view = (loaded: LoadRulesResult = real()) => productTypesView({ loaded, recent: new Map() });
const row = (configuration: string, loaded?: LoadRulesResult) => view(loaded).rows.find((r) => r.configuration === configuration)!;

describe('/rules product types', () => {
  it('72 rows with unique anchors (= slug) and every group counted in display order', () => {
    const v = view();
    expect(v.rows).toHaveLength(72);
    expect(new Set(v.rows.map((r) => r.anchorId)).size).toBe(72);
    expect(v.rows.every((r) => r.anchorId === r.slug && r.unit === `product-types/${r.slug}`)).toBe(true);
    expect(v.groups).toEqual([
      { group: 'card', count: 20 }, { group: 'sentiment-set', count: 16 }, { group: 'floral', count: 9 }, { group: 'sized', count: 9 },
      { group: 'pack-bundle', count: 12 }, { group: 'not-audited', count: 6 }, { group: 'ungrouped', count: 0 },
    ]);
  });

  it('a pack product type: pack rows with their path and prices, the PRICE-REF-PACK rule and its anchor', () => {
    const r = row('Lovepop Card Pack');
    expect(r).toMatchObject({ group: 'pack-bundle', audited: true, priceMethod: 'pack', nameKind: 'pattern_set', patternSet: 'pack', coverInside: 'auto' });
    const packs = r.detail.price!.tables.find((t) => t.kind === 'packs')!;
    expect(packs.rows[0]).toMatchObject({
      path: 'price.packs[size=3]', label: 'Pop-Up Card 3-Pack', attributes: { size: 3 },
      nonLicense: { kind: 'amount', value: 34 }, license: { kind: 'amount', value: 41 }, decision: { decided_by: 'Vi' },
    });
    expect(packs.rows[2]!.license).toEqual({ kind: 'null', labelKey: 'unknown' });
    expect(r.detail.catalogRules.map((c) => c.id)).toContain('PRICE-REF-PACK');
    expect(r.detail.historyHref).toBe('/rules/history?unit=product-types%2Flovepop-card-pack');
  });

  it('null prices are label keys: not-sold and unknown (never a sentence)', () => {
    const model = importedModel();
    const card = model.productTypes.find((p) => p.configuration === 'Lovepop Card')!;
    if (card.price?.method === 'fixed') card.price.prices.license = 'not-sold';
    const cells = row('Lovepop Card', loadAllRules({ source: createModelRuleSource(model) })).detail.price!.tables;
    expect(cells.find((t) => t.kind === 'prices')!.rows[0]!.license).toEqual({ kind: 'null', labelKey: 'not-sold' });
    expect(cells.find((t) => t.kind === 'title_variants')!.rows[0]).toMatchObject({ label: 'Gilded Gold', license: { kind: 'null', labelKey: 'unknown' } });
  });

  it('exactly one PRICE-REF-* rule per audited product type, none for the 6 not audited', () => {
    for (const r of view().rows) {
      const refs = r.detail.catalogRules.filter((c) => c.id.startsWith('PRICE-REF-'));
      expect(refs.length, r.configuration).toBe(r.audited ? 1 : 0);
      if (r.audited) expect(refs[0]!.id, r.configuration).toBe(`PRICE-REF-${({ fixed: 'FIXED', variants: 'VARIANTS', wreath_age: 'WREATH-AGE', nesting: 'NESTING', by_pack_size: 'PACK-SIZE', by_variant_keyword: 'VARIANT-KEYWORD', peer_mode: 'PEER-MODE', pack: 'PACK' } as const)[r.priceMethod!]}`);
    }
  });

  it('issues sit on their cell: a table issue on the table, a pattern issue on the pattern; info is only counted', () => {
    const blooms = row('Little Blooms');
    expect(blooms.detail.price!.tables.find((t) => t.kind === 'packs')!.issues.map((i) => [i.code, i.path])).toEqual([['UNUSED_PACKS', 'price.packs']]);
    expect(blooms.issueCounts.warnings).toBe(1);
    const paperpop = row('Paperpop Card Pack');
    const overlap = paperpop.detail.name!.patterns.find((p) => p.value === '{name} {n}-Pack')!;
    expect(overlap.issues.map((i) => i.code)).toEqual(['NAME_PATTERN_OVERLAP']);
    expect(overlap.issues[0]!.href).toBe('/rules#paperpop-card-pack');
    const card = row('Lovepop Card');
    expect(card.issueCounts).toMatchObject({ errors: 0, warnings: 0 });
    expect(card.issueCounts.infos).toBeGreaterThan(0);
    expect(card.detail.issues).toEqual([]);
  });

  it('filters are pure: group, audit, search; a value outside the lists is ignored', () => {
    const rows = view().rows;
    expect(filterProductTypes(rows, parseProductTypeFilter({ group: 'pack-bundle' }))).toHaveLength(12);
    expect(filterProductTypes(rows, parseProductTypeFilter({ audit: 'not-audited' }))).toHaveLength(6);
    expect(filterProductTypes(rows, parseProductTypeFilter({ q: '  card PACK ' })).map((r) => r.configuration)).toContain('Lovepop Card Pack');
    expect(parseProductTypeFilter({ group: 'nope', audit: ['audited', 'x'], q: undefined })).toEqual({ group: null, audit: 'audited', q: '' });
    expect(filterProductTypes(rows, parseProductTypeFilter({ group: "card' OR 1" }))).toHaveLength(72);
  });
});

describe('every link points at an anchor that exists', () => {
  it('product types → catalog rules and shared pattern sets; catalog → shared keys and product types', () => {
    const loaded = real();
    const pts = view(loaded);
    const cat = catalogView({ loaded });
    const shared = sharedUnitsView({ loaded, recent: new Map() });
    const anchors = new Set([
      ...pts.rows.map((r) => `/rules#${r.anchorId}`),
      ...cat.areas.flatMap((a) => a.rules.map((r) => `/rules/catalog#${r.anchorId}`)),
      ...shared.units.flatMap((u) => [`/rules/shared#${u.anchorId}`, ...u.fields.map((f) => `/rules/shared#${f.anchorId}`)]),
      '/rules',
    ]);
    const hrefs = [
      ...pts.rows.flatMap((r) => [...r.detail.catalogRules.map((c) => c.href), ...(r.detail.name?.patternSet ? [r.detail.name.patternSet.href] : [])]),
      ...cat.areas.flatMap((a) => a.rules.flatMap((r) => [...r.params.map((p) => p.href), ...r.productTypes.map((p) => p.href)])),
    ];
    expect(hrefs.length).toBeGreaterThan(500);
    expect(hrefs.filter((h) => h === null || !anchors.has(h))).toEqual([]);
    expect(cat.areas.flatMap((a) => a.rules)).toHaveLength(37);
    expect(cat.areas.find((a) => a.area === 'season')!.rules[0]!.params.find((p) => p.param === 'shared:seasons.occasions')).toEqual({
      param: 'shared:seasons.occasions', kind: 'shared', unit: 'seasons', key: 'occasions', href: '/rules/shared#shared-seasons--occasions',
    });
  });
});

describe('rules state as data', () => {
  const stale: RuleIssue = { severity: 'error', code: RULES_STALE, unit: WHOLE_RULES_UNIT, path: '', message: 'Câu cho Vi.\nStored rules cannot be upgraded: bad row (developer: fix the upgrade step, or restore the latest backup of the database)' };
  const withIssue = (base: LoadRulesResult, issue: RuleIssue): LoadRulesResult => ({ ...base, ok: false, rules: undefined, errors: [issue, ...base.errors], issues: [issue, ...base.issues] });

  it('ok, then stale (every rule still there, the technical line only), empty, invalid', () => {
    expect(rulesStateOf(real())).toMatchObject({ state: 'ok', messageCode: null, technical: [] });
    const s = withIssue(real(), stale);
    expect(rulesStateOf(s)).toEqual({ state: 'stale', messageCode: RULES_STALE, version: s.version, technical: ['rules: Stored rules cannot be upgraded: bad row (developer: fix the upgrade step, or restore the latest backup of the database)'] });
    expect(view(s).rows).toHaveLength(72);
    const empty = { severity: 'error' as const, code: RULES_EMPTY, unit: WHOLE_RULES_UNIT, path: '', message: 'the rule tables hold no rule' };
    expect(rulesStateOf(withIssue(real(), empty))).toMatchObject({ state: 'empty', messageCode: RULES_EMPTY, technical: ['rules: the rule tables hold no rule'] });
    const broken = loadAllRules({ source: brokenProfileSource() });
    expect(rulesStateOf(broken)).toMatchObject({ state: 'invalid', messageCode: null, technical: [expect.stringMatching(/^product-types\/lovepop-card › price\.prices\.non_license: /)] });
    expect(view(broken).rows).toHaveLength(71);
  });
});

it('no interface sentence in the view models and loaders: no Vietnamese text in their code', () => {
  const dir = path.join(process.cwd(), 'components/features/rules-reports');
  const mine = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && !['load-rules.ts', 'load-reports.ts'].includes(f));
  expect(mine.length).toBeGreaterThanOrEqual(12);
  const vietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/iu;
  expect(mine.filter((f) => vietnamese.test(fs.readFileSync(path.join(dir, f), 'utf8')))).toEqual([]);
});
