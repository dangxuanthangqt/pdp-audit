// The label keys the Rules view models return (plan 261201-1055 phase 07) are all in RULE_LABEL_KEYS, the list the UI
// words for i18n: every enum-like field and every `labelKey` of the four views, on today's real rules and on variants
// that reach the other keys (a not-sold price, each rules state).
import { describe, expect, it } from 'vitest';
import { catalogView } from '@/components/features/rules-reports/rule-catalog-view-model';
import { RULE_LABEL_KEYS } from '@/components/features/rules-reports/rule-label-keys';
import { productTypesView } from '@/components/features/rules-reports/rule-standard-view-model';
import { rulesStateOf } from '@/components/features/rules-reports/rules-page-state';
import { sharedUnitsView } from '@/components/features/rules-reports/shared-units-view-model';
import type { SharedValueView } from '@/components/features/rules-reports/shared-value-view';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { RULES_EMPTY, RULES_STALE, WHOLE_RULES_UNIT } from '@/lib/rules/rule-issue';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { brokenProfileSource, importedModel } from '../../fixtures/rules-standard/broken-unit';

const inList = (group: keyof typeof RULE_LABEL_KEYS, values: Iterable<string | null>) => {
  const allowed = new Set<string>(RULE_LABEL_KEYS[group]);
  return [...new Set(values)].filter((v): v is string => v !== null && !allowed.has(v));
};

function sharedLabelKeys(value: SharedValueView): string[] {
  if (value.kind !== 'table') return [];
  return [...value.columns.map((c) => c.labelKey), ...value.rows.flatMap((r) => Object.values(r.cells).flatMap(sharedLabelKeys))];
}

function withNotSold(): LoadRulesResult {
  const model = importedModel();
  const card = model.productTypes.find((p) => p.configuration === 'Lovepop Card')!;
  if (card.price?.method === 'fixed') card.price.prices.license = 'not-sold';
  return loadAllRules({ source: createModelRuleSource(model) });
}

describe('RULE_LABEL_KEYS covers every key the view models return', () => {
  it('/rules: groups, price methods, Cover/Inside, name kinds, price tables, null-price labels', () => {
    const rows = [loadAllRules(), withNotSold()].flatMap((loaded) => productTypesView({ loaded, recent: new Map() }).rows);
    const tables = rows.flatMap((r) => r.detail.price?.tables ?? []);
    const cells = tables.flatMap((t) => t.rows.flatMap((row) => [row.nonLicense, row.license]));
    const nullLabels = cells.flatMap((c) => (c?.kind === 'null' ? [c.labelKey] : []));
    expect(new Set(nullLabels)).toEqual(new Set(['not-sold', 'unknown']));
    expect(inList('productTypeGroup', rows.map((r) => r.group))).toEqual([]);
    expect(inList('priceMethod', rows.map((r) => r.priceMethod))).toEqual([]);
    expect(inList('coverInside', rows.map((r) => r.coverInside))).toEqual([]);
    expect(inList('nameKind', rows.map((r) => r.nameKind))).toEqual([]);
    expect(inList('priceTable', tables.map((t) => t.kind))).toEqual([]);
    expect(inList('nullPrice', nullLabels)).toEqual([]);
  });

  it('/rules/catalog: areas, statuses, applies-to and param kinds', () => {
    const rules = catalogView({ loaded: loadAllRules() }).areas.flatMap((a) => a.rules);
    expect(inList('catalogArea', rules.map((r) => r.area))).toEqual([]);
    expect(inList('catalogStatus', rules.map((r) => r.status))).toEqual([]);
    expect(inList('appliesTo', rules.map((r) => r.appliesTo.kind))).toEqual([]);
    expect(inList('catalogParamKind', rules.flatMap((r) => r.params.map((p) => p.kind)))).toEqual([]);
  });

  it('/rules/shared: every unit, key and column label key is listed (and the list has no key of a unit that does not exist)', () => {
    const withBubbles = loadAllRules({ source: createModelRuleSource(importedModel()) }); // the test source has no bubble list
    const units = sharedUnitsView({ loaded: withBubbles, recent: new Map() }).units;
    const keys = [...new Set(units.flatMap((u) => [u.labelKey, ...u.fields.flatMap((f) => [f.labelKey, ...sharedLabelKeys(f.value)])]))];
    expect(keys.length).toBeGreaterThan(50);
    expect(inList('shared', keys)).toEqual([]);
    expect(keys).toEqual(expect.arrayContaining(['shared.seasons.occasions.occasion', 'shared.collection-children.parents.parent', 'shared.naming.pattern_sets.patterns']));
    expect(RULE_LABEL_KEYS.shared).toEqual(expect.arrayContaining(['shared.collection-children.children.handle', 'shared.odoo-columns.columns.header']));
    expect(RULE_LABEL_KEYS.shared.every((k) => /^shared\.[a-z-]+(\.[a-z_]+){0,2}$/.test(k))).toBe(true);
  });

  it('rules states and their message codes', () => {
    const real = loadAllRules();
    const issue = (code: string) => ({ severity: 'error' as const, code, unit: WHOLE_RULES_UNIT, path: '', message: 'm' });
    const blocked = (code: string): LoadRulesResult => ({ ...real, ok: false, rules: undefined, errors: [issue(code)], issues: [issue(code)] });
    const states = [real, blocked(RULES_STALE), blocked(RULES_EMPTY), loadAllRules({ source: brokenProfileSource() })].map(rulesStateOf);
    expect(states.map((s) => s.state)).toEqual(['ok', 'stale', 'empty', 'invalid']);
    expect(inList('rulesState', states.map((s) => s.state))).toEqual([]);
    expect(inList('rulesMessage', states.map((s) => s.messageCode))).toEqual([]);
  });
});
