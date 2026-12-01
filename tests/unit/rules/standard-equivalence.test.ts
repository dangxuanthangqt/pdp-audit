// The equivalence gate (until the cutover): the real importer on the 9 Python copies → the rule tables of a migrated
// `:memory:` database → the database source → compileStandardRules must give exactly what the old loaders give on the
// same copies. Only three proven normalisations are allowed (each grep-checked against the checkers in
// plans/reports/reviewer-261201-phase-04-importer-sync-review.md, section 1):
//   1. retail / naming `configurations` key order (product types come out in slug order);
//   2. bundle `packs` grouped stably by configuration (slug order), file order inside a group;
//   3. the 4 Cover/Inside lists of description_rules compared as sets (they come out in slug order).
// Plus one named, harmless one: an absent Cover/Inside list and `[]` compare alike (`?? []` below), because the
// compiler always writes all 4 lists and lib/checks/description.ts reads each with `?? []`; today's file lists all 4
// (asserted), so it masks nothing.
// Everything else, `trademarks`, `title_edge_cases`, every other list and every Map (as ordered pairs), keeps its order;
// the last test proves the order comparison can fail.
import { describe, expect, it } from 'vitest';
import { loadCheckRules } from '@/lib/checks/context';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import type { RuleSet } from '@/lib/rules/load-all-rules';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { compileStandardRules } from '@/lib/rules/standard/compile-standard-rules';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { canonicalRuleDump as dump } from '../../helpers/canonical-rule-dump';
import { loadLegacy } from './legacy-rule-files-ordered-dump';
import { realModel, useRulesDb } from './rule-tables-test-db';

const slugOrder = (names: readonly string[]) => [...names].sort((a, b) => compareSlugs(productTypeSlug(a), productTypeSlug(b)));

/** `loadCheckRules()` (lib/checks/context.ts) built from one RuleSet: what it builds since phase 06. */
function checkRulesOf(r: RuleSet) {
  const desc = r.descriptionRules;
  return {
    retail: r.retailPrices.configurations,
    bundles: r.bundlePrices,
    priceSettings: { ...r.settings, title_edge_cases: r.retailPrices.title_edge_cases ?? [] },
    naming: r.namingRules,
    aliases: r.recipientAliases,
    description: { ...desc, old_sku_max: 'old_sku_max' in desc ? desc.old_sku_max : r.settings.old_sku_max },
  };
}

type CheckRules = ReturnType<typeof loadCheckRules>;
const bySlug = <T>(o: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(slugOrder(Object.keys(o)).map((k) => [k, o[k]!]));

/** The 3 normalisations of the gate applied to what the checkers receive. */
function normalised(r: CheckRules): unknown {
  const packs = r.bundles.packs;
  const groups = packs && slugOrder([...new Set(packs.map((p) => p.configuration))]).flatMap((c) => packs.filter((p) => p.configuration === c));
  const lists = ['cover_inside_exempt', 'cover_inside_old_exempt', 'front_required', 'cover_inside_extra'] as const;
  return {
    ...r,
    retail: bySlug(r.retail),
    bundles: { ...r.bundles, ...(groups && { packs: groups }) },
    naming: { ...r.naming, configurations: bySlug(r.naming.configurations) },
    description: { ...r.description, ...Object.fromEntries(lists.map((l) => [l, slugOrder(r.description[l] ?? [])])) },
  };
}

describe('equivalence gate: Python copies → importer → database → compile == old loaders on the copies', () => {
  const open = useRulesDb();
  const fromDatabase = () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), { actor: 'gate', source: 'python-sync', reason: 'gate', sourceRef: 'gate' });
    const snapshot = createDatabaseRuleSource(h).load();
    expect(snapshot.issues).toEqual([]);
    return compileStandardRules(snapshot.data!);
  };
  const compiled = fromDatabase();
  const old = loadLegacy();

  it('retail and naming: same rules, product types in slug order (normalisation 1 only)', () => {
    for (const key of ['retailPrices', 'namingRules'] as const) {
      const got = Object.keys(compiled[key].configurations);
      expect(got).toEqual(slugOrder(Object.keys(old[key].configurations)));
      const reordered = { ...old[key], configurations: Object.fromEntries(got.map((c) => [c, old[key].configurations[c]])) };
      expect(compiled[key]).toStrictEqual(reordered);
      expect(dump(compiled[key])).toEqual(dump(reordered));
    }
  });

  it('bundle prices: packs grouped by configuration in slug order, file order inside a group (normalisation 2)', () => {
    const order = slugOrder([...new Set(old.bundlePrices.packs!.map((p) => p.configuration))]);
    const grouped = { ...old.bundlePrices, packs: order.flatMap((c) => old.bundlePrices.packs!.filter((p) => p.configuration === c)) };
    expect(compiled.bundlePrices).toStrictEqual(grouped);
    expect(dump(compiled.bundlePrices)).toEqual(dump(grouped));
  });

  it('description rules: the 4 Cover/Inside lists as sets (normalisation 3), everything else identical', () => {
    const lists = ['cover_inside_exempt', 'cover_inside_old_exempt', 'front_required', 'cover_inside_extra'] as const;
    const sorted = { ...old.descriptionRules, ...Object.fromEntries(lists.map((l) => [l, slugOrder(old.descriptionRules[l] ?? [])])) };
    for (const l of lists) expect(old.descriptionRules[l], `${l} is listed in the file`).toBeDefined();
    for (const l of lists) expect(new Set(compiled.descriptionRules[l])).toEqual(new Set(old.descriptionRules[l]));
    expect(dump(compiled.descriptionRules)).toEqual(dump(sorted));
  });

  it.each(['recipientAliases', 'settings', 'odooColumns', 'seasons', 'collectionChildren'] as const)('%s: identical, key order included', (key) => {
    expect(compiled[key]).toStrictEqual(old[key]);
    expect(dump(compiled[key])).toEqual(dump(old[key]));
  });

  it('trademarks, title_edge_cases and every Map keep their file order exactly', () => {
    expect(dump(compiled.namingRules.trademarks)).toEqual(dump(old.namingRules.trademarks));
    expect(dump(compiled.retailPrices.title_edge_cases)).toEqual(dump(old.retailPrices.title_edge_cases));
    for (const [cfg, rule] of Object.entries(old.retailPrices.configurations)) {
      const got = compiled.retailPrices.configurations[cfg]!;
      for (const k of ['by_pack_size', 'fixed_by_pack_size'] as const) expect(dump(got[k])).toEqual(dump(rule[k]));
      expect(dump(got.manual_prices)).toEqual(dump(rule.manual_prices));
    }
  });

  it('loadCheckRules(): what the checkers receive is the same on both sides (same 3 normalisations)', () => {
    const now = loadCheckRules(); // since phase 06 from the rules the app runs on (here the test source: the importer's model)
    expect(dump(now)).toEqual(dump(checkRulesOf(compiled))); // the mirror above builds exactly what loadCheckRules builds
    expect(dump(normalised(now))).toEqual(dump(normalised(checkRulesOf(old))));
  });

  it('the order checks bite: two trademarks or two occasions swapped in the model are caught (toStrictEqual alone would not)', () => {
    const swapFirstTwo = <T>(list: T[]) => list.splice(0, 2, list[1]!, list[0]!);
    const model = realModel();
    swapFirstTwo(model.shared.naming.trademarks!);
    swapFirstTwo(model.shared.seasons.occasions);
    const mutated = compileStandardRules(model);
    expect(mutated.seasons).toStrictEqual(old.seasons);
    expect(dump(mutated.seasons)).not.toEqual(dump(old.seasons));
    expect(dump(mutated.namingRules.trademarks)).not.toEqual(dump(old.namingRules.trademarks));
  });
});
