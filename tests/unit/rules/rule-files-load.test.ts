// Since the cutover (2026-12-02) the rules live in the app database, seeded from rules/rules-seed.json; the original
// rule files are gone. What stays checked here: the business-rule docs copied from the original tool keep their pinned
// sha256, the rules the app runs on (the seed, compiled) still parse exactly as ruamel.yaml parsed the original files
// at the cutover (python-parsed-rules.json, a fixed dump), and the composite loaders the checkers use.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadAllRules, type RuleSet } from '@/lib/rules/load-all-rules';
import { loadNameRules, loadPriceRules, loadSettings } from '@/lib/rules/rule-sets';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { readManualChildrenFile } from '@/lib/scan/read-manual-children-file';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { seedRuleModel } from '../../helpers/seed-rule-model';
import { untag } from '../../helpers/golden-fixtures';
import copied from './copied-files-sha256.json';
// A fixed dump of the original files as Python's ruamel.yaml (safe, pure) parsed them at the cutover.
import pythonParsed from './python-parsed-rules.json';

const ROOT = process.cwd();
const sha = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** Map → plain JSON-like value with int keys as `$dict` pairs, so it compares with the Python dump. */
function asPythonDump(v: unknown): unknown {
  if (v instanceof Map) return { $dict: [...v].map(([k, x]) => [k, asPythonDump(x)]) };
  if (Array.isArray(v)) return v.map(asPythonDump);
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, asPythonDump(x)]));
  return v;
}

describe('the business-rule docs are byte-identical copies of the original tool', () => {
  it.each(Object.entries(copied.files))('%s', (file, want) => {
    expect(sha(path.join(ROOT, file)), `${file} must not be edited or re-formatted`).toBe(want);
  });

  it('the original rule and config files are gone (the database is the only source of the rules)', () => {
    expect(fs.existsSync(path.join(ROOT, 'config'))).toBe(false);
    expect(fs.readdirSync(path.join(ROOT, 'rules')).sort()).toEqual(['catalog', 'rules-seed.json']);
  });
});

const slugOrder = (names: readonly string[]) => [...names].sort((a, b) => compareSlugs(productTypeSlug(a), productTypeSlug(b)));
type Dumped = Record<string, unknown>;
const BUNDLES = 'rules/bundle_prices.yaml';
const DESCRIPTION = 'rules/description_rules.yaml';

/**
 * Orders the compiled side cannot keep (they come out in product type slug order): bundle packs grouped by
 * configuration, the 4 Cover/Inside lists. Applied to both sides; every other order is compared as is.
 */
function gateOrder(file: string, v: Dumped): Dumped {
  if (file === BUNDLES) {
    const packs = v.packs as { configuration: string }[];
    return { ...v, packs: slugOrder([...new Set(packs.map((p) => p.configuration))]).flatMap((c) => packs.filter((p) => p.configuration === c)) };
  }
  if (file !== DESCRIPTION) return v;
  const lists = ['cover_inside_exempt', 'cover_inside_old_exempt', 'front_required', 'cover_inside_extra'];
  return { ...v, ...Object.fromEntries(lists.map((l) => [l, slugOrder((v[l] as string[] | undefined) ?? [])])) };
}

describe('the compiled seed parses exactly as ruamel.yaml (safe) parsed the original files', () => {
  const loaded = loadAllRules({ source: createModelRuleSource(seedRuleModel()) });
  if (!loaded.ok) throw new Error(loaded.errors.map((i) => i.message).join('\n'));
  const rules: RuleSet = loaded.rules;
  const parsed: Record<string, unknown> = {
    'rules/retail_prices.yaml': rules.retailPrices,
    [BUNDLES]: rules.bundlePrices,
    'rules/naming_rules.yaml': rules.namingRules,
    [DESCRIPTION]: rules.descriptionRules,
    'config/settings.yaml': rules.settings,
    'config/recipient_aliases.yaml': rules.recipientAliases,
    'config/seasons.yaml': rules.seasons,
    'config/collection_children.yaml': rules.collectionChildren,
  };

  it.each(Object.entries(parsed))('%s', (file, value) => {
    expect(gateOrder(file, asPythonDump(value) as Dumped)).toEqual(gateOrder(file, (pythonParsed as Record<string, Dumped>)[file]!));
  });

  it('config/odoo_columns.yaml columns', () => {
    expect(rules.odooColumns).toEqual(untag((pythonParsed['config/odoo_columns.yaml'] as { columns: unknown }).columns));
  });

  it('keeps integer keys as numbers, in file order (Python int dict keys)', () => {
    const retail = rules.retailPrices.configurations;
    expect([...retail['Paperpop Card Pack']!.by_pack_size!.keys()]).toEqual([36, 12]);
    expect(retail['Stickerpop']!.by_pack_size!.get(5)).toEqual({ non_license: 13, license: 15 });
    expect(retail['Little Blooms']!.fixed_by_pack_size!.get(5)).toEqual({ non_license: 20 });
    expect(retail['Bouquet & Sentiment Card']!.manual_prices!.non_license!.get(26)).toMatch(/old bouquet line/);
  });

  it('shared values that were aliases in the original files are copies (Advent Calendar = Adventure Boxes, sentiment patterns)', () => {
    const retail = rules.retailPrices.configurations;
    expect(retail['Adventure Boxes']).toEqual(retail['Advent Calendar']);
    expect(rules.namingRules.configurations['Wreaths & Sentiment Card']!.patterns).toEqual(['{name} Sentiment Set[ for {recipient}]']);
  });
});

describe('composite loaders (Python runner.load_price_rules / load_name_rules), from the rules the app runs on', () => {
  it('load_price_rules: retail configurations, bundle rules, settings + title_edge_cases', () => {
    const [retail, bundles, settings] = loadPriceRules();
    expect(retail['Lovepop Card']!.prices).toEqual({ non_license: 13, license: 15 });
    expect(bundles.packs!.find((p) => p.name === 'Pop-Up Card 3-Pack')!.non_license).toBe(34);
    expect(settings.old_sku_max).toBe(5000);
    expect(settings.wreath_new_min).toBe(5000);
    expect(settings.title_edge_cases.map((e) => e.keyword)).toEqual(['OK Go', 'Gilded Gold']);
  });

  it('load_name_rules: naming rules and recipient aliases', () => {
    const [rules, aliases] = loadNameRules();
    expect(rules.trademarks!['Paperpop']).toBe('Paperpop®');
    expect(aliases.recipients!['Grandmother']).toEqual(['Grandma', 'Grandmother', 'Nana']);
    expect(aliases.language_prefixes).toEqual(['Spanish']);
  });

  it('returns the cached object while the rules version does not change', () => {
    expect(loadSettings()).toBe(loadSettings());
  });

  it('reads a collection_children file given by path (Python apply_manual_children(conn, path)); a missing file is no list', () => {
    expect(readManualChildrenFile('tests/fixtures/manual-children/collection-children.yaml')!['pop-up-christmas-cards']![0]).toEqual({
      handle: 'religious-christmas-cards-decor',
      label: 'Religious',
    });
    expect(readManualChildrenFile('tests/fixtures/no-collection-children.yaml')).toBeNull();
  });
});
