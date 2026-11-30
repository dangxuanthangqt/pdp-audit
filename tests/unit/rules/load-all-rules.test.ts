import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { clearRuleFileCache, RuleFileError } from '@/lib/rules/load-rule-file';
import { loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { RULE_FILES } from '@/lib/rules/rule-sets';
import { DataStatus } from '@/lib/views/types';

beforeEach(() => clearRuleFileCache());
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-all-rules-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('loadAllRules never throws for a bad YAML: it returns RuleSet or readable errors', () => {
  it('returns every rule set for the real files', () => {
    const res = loadAllRules();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.rules).sort()).toEqual(
      ['bundlePrices', 'collectionChildren', 'descriptionRules', 'namingRules', 'odooColumns', 'recipientAliases', 'retailPrices', 'seasons', 'settings'],
    );
    expect(Object.isFrozen(res.rules.settings)).toBe(true);
  });

  it('a typo in one file yields "<file>: <key path>: <message>" and the other files still load', () => {
    const res = loadAllRules({ retailPrices: 'tests/unit/rules/bad-rules/retail_prices.yaml' });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]).toBeInstanceOf(RuleFileError);
    expect(ruleErrorLines(res.errors)).toEqual([
      'tests/unit/rules/bad-rules/retail_prices.yaml: configurations["Lovepop Card"].prices: Unrecognized key: "non_lisence"',
    ]);
  });

  it('reports YAML syntax errors, missing files and several broken files together', () => {
    const syntax = path.join(tmp, 'syntax.yaml');
    fs.writeFileSync(syntax, 'old_sku_max: [1, 2\n');
    const res = loadAllRules({ settings: syntax, seasons: path.join(tmp, 'missing.yaml') });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    const lines = ruleErrorLines(res.errors);
    expect(lines.some((l) => /syntax\.yaml: /.test(l))).toBe(true);
    expect(lines.some((l) => /missing\.yaml: cannot read file \(ENOENT\)/.test(l))).toBe(true);
    expect(res.errors).toHaveLength(2);
  });

  it('lets a non-rule error (a real bug) propagate instead of hiding it', () => {
    expect(() => loadAllRules({ settings: 42 as unknown as string })).toThrow();
  });

  it('DataStatus.rules entries can carry the error text', () => {
    const base = { catalog_refreshed_at: null, catalog_age: null, catalog_count: null, odoo_source: null, odoo_source_date: null, collections_refreshed_at: null };
    const ok = DataStatus.safeParse({ ...base, rules: [{ name: RULE_FILES.settings, modified: '2026-11-30T10:00:00' }] });
    expect(ok.success).toBe(true);
    const bad = DataStatus.parse({ ...base, rules: [{ name: 'rules/x.yaml', modified: '', error: 'rules/x.yaml: a.b: Invalid input' }] });
    expect(bad.rules[0]!.error).toBe('rules/x.yaml: a.b: Invalid input');
  });
});
