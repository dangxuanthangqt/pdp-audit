import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEGACY_RULE_COPIES as R } from '@/lib/rules/legacy/legacy-rule-copies';
import * as legacy from '@/lib/rules/legacy/load-legacy-rule-files';
import { loadAllRules, type RuleSet } from '@/lib/rules/load-all-rules';
import { loadNameRules, loadPriceRules, loadSettings } from '@/lib/rules/rule-sets';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { readManualChildrenFile } from '@/lib/scan/read-manual-children-file';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { importedModel } from '../../fixtures/rules-standard/broken-unit';
import { untag } from '../../helpers/golden-fixtures';
import copied from './copied-files-sha256.json';
// Generated with: python -I tests/unit/rules/dump-python-parsed-rules.py ../lovepop-pdp-audit (ruamel.yaml safe, pure)
import pythonParsed from './python-parsed-rules.json';

const ROOT = process.cwd();
const PY_ROOT = path.resolve(ROOT, '..', 'lovepop-pdp-audit');
const sha = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
/** sha256 after CRLF → LF, as `npm run rules:sync` copies it (a Windows checkout of the Python tool may have CRLF). */
const lfSha = (file: string) => createHash('sha256').update(fs.readFileSync(file, 'latin1').replace(/\r\n/g, '\n'), 'latin1').digest('hex');

/** Map → plain JSON-like value with int keys as `$dict` pairs, so it compares with the Python dump. */
function asPythonDump(v: unknown): unknown {
  if (v instanceof Map) return { $dict: [...v].map(([k, x]) => [k, asPythonDump(x)]) };
  if (Array.isArray(v)) return v.map(asPythonDump);
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, asPythonDump(x)]));
  return v;
}

describe('rule and config files are byte-identical copies of the Python tool', () => {
  it.each(Object.entries(copied.files))('%s', (file, want) => {
    expect(sha(path.join(ROOT, file)), `${file} must not be edited or re-formatted`).toBe(want);
    // The YAML is the contract with the Python tool, so it is also compared with the live original when it is next to
    // this checkout. The business-rule docs (PROGRESS.md, ...) are living documents in Python and change daily: they
    // are pinned by the committed hash only, never against the live copy.
    if (!file.endsWith('.yaml')) return;
    const original = file.startsWith('rules/') ? path.join(PY_ROOT, 'data', file) : path.join(PY_ROOT, file);
    if (fs.existsSync(original)) expect(lfSha(original), `the Python original of ${file} changed since the copy (npm run rules:sync)`).toBe(want);
  });

  it('covers every YAML file in rules/ and config/', () => {
    const yamls = ['rules', 'config'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.yaml')).map((f) => `${d}/${f}`));
    expect(yamls.sort()).toEqual(Object.keys(copied.files).filter((f) => f.endsWith('.yaml')).sort());
    expect(Object.values(R).sort()).toEqual(yamls.sort());
  });
});

const slugOrder = (names: readonly string[]) => [...names].sort((a, b) => compareSlugs(productTypeSlug(a), productTypeSlug(b)));
type Dumped = Record<string, unknown>;

/**
 * Orders the compiled side cannot keep (normalisations 2 and 3 of the equivalence gate, standard-equivalence.test.ts):
 * bundle packs grouped by configuration in slug order, the 4 Cover/Inside lists in slug order. Applied to both sides.
 */
function gateOrder(file: string, v: Dumped): Dumped {
  if (file === R.bundlePrices) {
    const packs = v.packs as { configuration: string }[];
    return { ...v, packs: slugOrder([...new Set(packs.map((p) => p.configuration))]).flatMap((c) => packs.filter((p) => p.configuration === c)) };
  }
  if (file !== R.descriptionRules) return v;
  const lists = ['cover_inside_exempt', 'cover_inside_old_exempt', 'front_required', 'cover_inside_extra'];
  return { ...v, ...Object.fromEntries(lists.map((l) => [l, slugOrder((v[l] as string[] | undefined) ?? [])])) };
}

/** What the app runs on: the importer's model of these copies (bubble lists included), compiled. */
function compiledFromModel(): RuleSet {
  const res = loadAllRules({ source: createModelRuleSource(importedModel()) });
  if (!res.ok) throw new Error(res.errors.map((i) => i.message).join('\n'));
  return res.rules;
}

describe.each([
  ['the old loaders on the copies', false, (): RuleSet => ({
    retailPrices: legacy.loadLegacyRetailPrices(R.retailPrices),
    bundlePrices: legacy.loadLegacyBundlePrices(R.bundlePrices),
    namingRules: legacy.loadLegacyNamingRules(R.namingRules),
    descriptionRules: legacy.loadLegacyDescriptionRules(R.descriptionRules),
    settings: legacy.loadLegacySettings(R.settings),
    recipientAliases: legacy.loadLegacyRecipientAliases(R.recipientAliases),
    odooColumns: legacy.loadLegacyOdooColumnsFile(R.odooColumns).columns,
    seasons: legacy.loadLegacySeasons(R.seasons),
    collectionChildren: legacy.loadLegacyCollectionChildren(R.collectionChildren),
  })],
  ['the compiled model of the copies', true, compiledFromModel],
] as const)('%s parse exactly as ruamel.yaml (safe) parses the files in Python', (_label, compiled, load) => {
  const rules = load();
  const parsed: Record<string, unknown> = {
    [R.retailPrices]: rules.retailPrices,
    [R.bundlePrices]: rules.bundlePrices,
    [R.namingRules]: rules.namingRules,
    [R.descriptionRules]: rules.descriptionRules,
    [R.settings]: rules.settings,
    [R.recipientAliases]: rules.recipientAliases,
    [R.seasons]: rules.seasons,
    [R.collectionChildren]: rules.collectionChildren,
  };

  const order = (file: string, v: unknown) => (compiled ? gateOrder(file, v as Dumped) : v);
  it.each(Object.entries(parsed))('%s', (file, value) => {
    expect(order(file, asPythonDump(value))).toEqual(order(file, (pythonParsed as Record<string, unknown>)[file]));
  });

  it('config/odoo_columns.yaml columns', () => {
    expect(rules.odooColumns).toEqual(untag((pythonParsed[R.odooColumns] as { columns: unknown }).columns));
  });

  it('keeps integer keys as numbers, in file order (Python int dict keys)', () => {
    const retail = rules.retailPrices.configurations;
    expect([...retail['Paperpop Card Pack']!.by_pack_size!.keys()]).toEqual([36, 12]);
    expect(retail['Stickerpop']!.by_pack_size!.get(5)).toEqual({ non_license: 13, license: 15 });
    expect(retail['Little Blooms']!.fixed_by_pack_size!.get(5)).toEqual({ non_license: 20 });
    expect(retail['Bouquet & Sentiment Card']!.manual_prices!.non_license!.get(26)).toMatch(/old bouquet line/);
  });

  it('resolves anchors and aliases (Advent Calendar = Adventure Boxes, sentiment patterns)', () => {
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
    expect(readManualChildrenFile(R.collectionChildren)!['pop-up-christmas-cards']![0]).toEqual({
      handle: 'religious-christmas-cards-decor',
      label: 'Religious',
    });
    expect(readManualChildrenFile('tests/fixtures/no-collection-children.yaml')).toBeNull();
  });
});
