import { describe, expect, it } from 'vitest';
import { formatIssue } from '@/lib/rules/rule-issue';
import { compileStandardRules } from '@/lib/rules/standard/compile-standard-rules';
import { parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { dump, loadLegacy } from './legacy-rule-files-ordered-dump';
import { minimalModel } from './standard-minimal-fixture';
import { standardModelFromLegacyFiles } from './standard-model-from-legacy-files';

describe("compileStandardRules on today's real rules equals the old loaders", () => {
  const compiled = compileStandardRules(standardModelFromLegacyFiles());
  const old = loadLegacy();
  const slugOrder = (names: string[]) => [...names].sort((a, b) => compareSlugs(productTypeSlug(a), productTypeSlug(b)));

  it('product types come out in slug order (code units), the only order change in retail and naming', () => {
    for (const key of ['retailPrices', 'namingRules'] as const) {
      const got = Object.keys(compiled[key].configurations);
      expect(got).toEqual(slugOrder(Object.keys(old[key].configurations)));
      const reordered = { ...old[key], configurations: Object.fromEntries(got.map((c) => [c, old[key].configurations[c]])) };
      expect(dump(compiled[key])).toEqual(dump(reordered));
    }
  });

  it('bundle prices: packs grouped by product type in slug order, file order inside a group; bundles in file order', () => {
    const order = slugOrder([...new Set(old.bundlePrices.packs!.map((p) => p.configuration))]);
    const grouped = order.flatMap((c) => old.bundlePrices.packs!.filter((p) => p.configuration === c));
    expect(dump(compiled.bundlePrices)).toEqual(dump({ ...old.bundlePrices, packs: grouped }));
  });

  it('description rules: the 4 Cover/Inside lists hold the same names (slug order), everything else identical', () => {
    const lists = ['cover_inside_exempt', 'cover_inside_old_exempt', 'front_required', 'cover_inside_extra'] as const;
    const sorted = { ...old.descriptionRules, ...Object.fromEntries(lists.map((l) => [l, slugOrder([...(old.descriptionRules[l] ?? [])])])) };
    expect(dump(compiled.descriptionRules)).toEqual(dump(sorted));
    expect('old_sku_max' in compiled.descriptionRules).toBe(false);
  });

  it.each(['recipientAliases', 'settings', 'odooColumns', 'seasons', 'collectionChildren'] as const)('%s: identical, key order included', (key) => {
    expect(compiled[key]).toStrictEqual(old[key]);
    expect(dump(compiled[key])).toEqual(dump(old[key]));
  });

  it('trademarks, title_edge_cases and every Map keep their file order', () => {
    expect(dump(compiled.namingRules.trademarks)).toEqual(dump(old.namingRules.trademarks));
    expect(dump(compiled.retailPrices.title_edge_cases)).toEqual(dump(old.retailPrices.title_edge_cases));
    expect([...compiled.retailPrices.configurations['Paperpop Card Pack']!.by_pack_size!.keys()]).toEqual([36, 12]);
    expect(compiled.retailPrices.configurations['Little Blooms']!.fixed_by_pack_size!.get(5)).toStrictEqual({ non_license: 20 });
  });
});

describe('the model survives a JSON round trip (how phase 03 stores it): same model, same compile, same order', () => {
  const roundTrip = (data: StandardRuleData): StandardRuleData => {
    const res = parseStandardRuleData(JSON.parse(JSON.stringify(data)) as { productTypes: unknown; shared: unknown });
    if ('issues' in res) throw new Error(res.issues.map(formatIssue).join('\n'));
    return res.value;
  };

  it.each([
    ['the real rules', standardModelFromLegacyFiles],
    ['the minimal fixture', minimalModel],
  ])('%s', (_name, load) => {
    const data = load();
    const back = roundTrip(data);
    expect(back).toStrictEqual(data);
    expect(dump(back)).toEqual(dump(data));
    expect(dump(compileStandardRules(back))).toEqual(dump(compileStandardRules(data)));
  });
});
