import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  loadBundlePrices,
  loadCollectionChildren,
  loadDescriptionRules,
  loadNameRules,
  loadNamingRules,
  loadOdooColumns,
  loadPriceRules,
  loadRecipientAliases,
  loadRetailPricesFile,
  loadSeasonsConfig,
  loadSettings,
  RULE_FILES,
} from '@/lib/rules/rule-sets';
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
    expect(Object.values(RULE_FILES).sort()).toEqual(yamls.sort());
  });
});

describe('YAML parses exactly as ruamel.yaml (safe) parses it in Python', () => {
  const parsed: Record<string, unknown> = {
    [RULE_FILES.retailPrices]: loadRetailPricesFile(),
    [RULE_FILES.bundlePrices]: loadBundlePrices(),
    [RULE_FILES.namingRules]: loadNamingRules(),
    [RULE_FILES.descriptionRules]: loadDescriptionRules(),
    [RULE_FILES.settings]: loadSettings(),
    [RULE_FILES.recipientAliases]: loadRecipientAliases(),
    [RULE_FILES.seasons]: loadSeasonsConfig(),
    [RULE_FILES.collectionChildren]: loadCollectionChildren(),
  };

  it.each(Object.entries(parsed))('%s', (file, value) => {
    expect(asPythonDump(value)).toEqual((pythonParsed as Record<string, unknown>)[file]);
  });

  it('config/odoo_columns.yaml columns', () => {
    expect(loadOdooColumns()).toEqual(untag((pythonParsed[RULE_FILES.odooColumns] as { columns: unknown }).columns));
  });

  it('keeps integer keys as numbers, in file order (Python int dict keys)', () => {
    const retail = loadRetailPricesFile().configurations;
    expect([...retail['Paperpop Card Pack']!.by_pack_size!.keys()]).toEqual([36, 12]);
    expect(retail['Stickerpop']!.by_pack_size!.get(5)).toEqual({ non_license: 13, license: 15 });
    expect(retail['Little Blooms']!.fixed_by_pack_size!.get(5)).toEqual({ non_license: 20 });
    expect(retail['Bouquet & Sentiment Card']!.manual_prices!.non_license!.get(26)).toMatch(/old bouquet line/);
  });

  it('resolves anchors and aliases (Advent Calendar = Adventure Boxes, sentiment patterns)', () => {
    const retail = loadRetailPricesFile().configurations;
    expect(retail['Adventure Boxes']).toEqual(retail['Advent Calendar']);
    const naming = loadNamingRules().configurations;
    expect(naming['Wreaths & Sentiment Card']!.patterns).toEqual(['{name} Sentiment Set[ for {recipient}]']);
  });
});

describe('composite loaders (Python runner.load_price_rules / load_name_rules)', () => {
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

  it('returns the cached object until the file changes', () => {
    expect(loadSettings()).toBe(loadSettings());
  });

  it('reads a collection_children file given by path (Python apply_manual_children(conn, path))', () => {
    expect(loadCollectionChildren(RULE_FILES.collectionChildren)['pop-up-christmas-cards']![0]).toEqual({
      handle: 'religious-christmas-cards-decor',
      label: 'Religious',
    });
  });
});
