// loadAllRules (phase 06): one reading of a rule source + the repo catalog → the 9 old-format objects, per file, and
// every issue with its unit and path. A broken unit never throws: it comes back as `<unit> › <path>: <message>` lines,
// the other units stay usable for the jobs that need only them (UNITS_BY_JOB), catalog problems never block.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadAllRules, ruleErrorLines, ruleFileResult } from '@/lib/rules/load-all-rules';
import { RULE_SET_FILES } from '@/lib/rules/build-loaded-rules';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { DataStatus } from '@/lib/views/types';
import { brokenProfileSource, brokenThresholdsSource, importedModel } from '../../fixtures/rules-standard/broken-unit';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-all-rules-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('loadAllRules never throws for a broken unit: it returns the rule set or readable issues', () => {
  it('returns every rule set for the default (test) source, frozen', () => {
    const res = loadAllRules();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.rules).sort()).toEqual([...RULE_SET_FILES].sort());
    expect(Object.isFrozen(res.rules.settings)).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.issues.every((i) => i.severity !== 'error')).toBe(true);
  });

  it('a broken product type yields "<unit> › <path>: <message>"; the shared units still compile', () => {
    const res = loadAllRules({ source: brokenProfileSource() });
    expect(res.ok).toBe(false);
    expect(res.errors.map((i) => [i.code, i.unit, i.path])).toEqual([['UNIT_SCHEMA_INVALID', 'product-types/lovepop-card', 'price.prices.non_license']]);
    expect(ruleErrorLines(res.errors)).toEqual([
      'product-types/lovepop-card › price.prices.non_license: expected a price: a number, { old, new }, "not-sold" or "unknown"',
    ]);
    expect(Object.keys(res.files).sort()).toEqual(['collectionChildren', 'odooColumns', 'recipientAliases', 'seasons', 'settings']);
    expect(ruleFileResult(res, 'seasons', 'seasons')).toHaveProperty('value', res.files.seasons);
    expect(ruleFileResult(res, 'retailPrices', 'checks')).toEqual({ issues: res.errors });
  });

  it('a broken shared unit blocks the checks and only the jobs reading it', () => {
    const res = loadAllRules({ source: brokenThresholdsSource() });
    expect(ruleErrorLines(res.errors)).toEqual(['shared/thresholds › old_sku_max: Invalid input: expected number, received string']);
    expect(res.files.settings).toBeUndefined();
    for (const [file, job] of [['odooColumns', 'odoo-load'], ['seasons', 'seasons'], ['collectionChildren', 'catalog']] as const) {
      expect(ruleFileResult(res, file, job), job).toHaveProperty('value');
    }
  });

  it('a blocking issue of one data-loading unit blocks that unit only (shared/seasons, repeated occasion)', () => {
    const model = importedModel();
    const [first] = model.shared.seasons.occasions;
    model.shared.seasons.occasions.push(structuredClone(first!));
    const res = loadAllRules({ source: createModelRuleSource(model) });
    expect(res.ok).toBe(false);
    expect(ruleFileResult(res, 'seasons', 'seasons')).toMatchObject({ issues: [{ code: 'SEASON_DUPLICATE_OCCASION', unit: 'shared/seasons' }] });
    expect(ruleFileResult(res, 'odooColumns', 'odoo-load')).toHaveProperty('value');
  });

  it('catalog problems are shown apart and never block (catalogDir: a folder with one bad file)', () => {
    fs.writeFileSync(path.join(tmp, 'price.yaml'), 'not: [a list\n');
    const res = loadAllRules({ source: createModelRuleSource(importedModel()), catalogDir: tmp });
    expect(res.catalogIssues.map((i) => [i.code, i.severity])).toEqual([['CATALOG_FILE_INVALID', 'error']]);
    expect([res.ok, res.errors]).toEqual([true, []]);
  });

  it('lets a source that is not one (a real bug) throw instead of hiding it', () => {
    expect(() => loadAllRules({ source: 42 as never })).toThrow(TypeError);
  });

  it('DataStatus.rules entries can carry the error text', () => {
    const base = { catalog_refreshed_at: null, catalog_age: null, catalog_count: null, odoo_source: null, odoo_source_date: null, collections_refreshed_at: null };
    const ok = DataStatus.safeParse({ ...base, rules: [{ name: 'Quy tắc (CSDL) · phiên bản 1', modified: '2026-11-30T10:00' }] });
    expect(ok.success).toBe(true);
    const bad = DataStatus.parse({ ...base, rules: [{ name: 'Quy tắc (CSDL) · phiên bản 1', modified: '', error: 'shared/thresholds › old_sku_max: Invalid input' }] });
    expect(bad.rules[0]!.error).toBe('shared/thresholds › old_sku_max: Invalid input');
  });
});
