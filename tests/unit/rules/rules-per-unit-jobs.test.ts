// Each job reads only the rule unit it needs (phase 06, UNITS_BY_JOB, controller decision 4), as each YAML file was
// on its own before: a broken product type or stored rules that cannot be brought up to date (RULES_STALE) stop the
// checking jobs only; the catalog
// job still applies the manual bubble lists, the Odoo load still reads its column table, the season pages and the
// holiday job still read the seasons — the last good value in the database, the banner still shown.
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { ensureRulesSeeded } from '@/lib/rules/import/ensure-rules-seeded';
import { rulesImportBlock } from '@/lib/rules/import/rules-import-status';
import { ensureRulesOnce, resetRulesImportState } from '@/lib/rules/app-rule-source';
import { clearRulesCache, loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { loadCollectionChildren, loadOdooColumns, loadSeasonsConfig } from '@/lib/rules/rule-sets';
import type { RuleIssue } from '@/lib/rules/rule-issue';
import { RuleUnitError } from '@/lib/rules/rule-unit-error';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';
import { applyManualChildren } from '@/lib/scan/bubbles';
import { XlsxOdooSource } from '@/lib/sources/odoo-file';
import { brokenProfileSource } from '../../fixtures/rules-standard/broken-unit';
import { all } from '../../helpers/memory-db';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { tempDirFactory, writeExport } from '../sources-extra/xlsx-helper';
import { useRulesDb } from './rule-tables-test-db';

vi.mock('@/lib/rules/import/ensure-rules-seeded', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/ensure-rules-seeded')>();
  return { ...real, ensureRulesSeeded: vi.fn(real.ensureRulesSeeded) };
});

const tempDir = tempDirFactory();
afterEach(() => {
  setDefaultRuleSourceForTests(importedRuleSource);
  resetRulesImportState();
  clearRulesCache();
});

const useSource = (source: RuleSource) => setDefaultRuleSourceForTests(() => source);

/** The work of the 3 non-checking jobs on the current default rules. */
async function nonCheckingJobsStillRun(h: Parameters<typeof applyManualChildren>[0]) {
  expect(applyManualChildren(h)).toBeGreaterThan(0); // catalog job: the real bubble lists of the rules in use
  expect(all(h, "select distinct source from collection_children")).toEqual([{ source: 'manual' }]);
  expect(Object.keys(loadSeasonsConfig().occasions)).toContain('Christmas'); // season pages, holiday job
  const file = path.join(tempDir(), 'export.xlsx');
  await writeExport(file, [{ record_id: 1, sku: 'LP1', product_configuration: 'Lovepop Card', shopify_status: 'Active' }]);
  expect((await new XlsxOdooSource({ path: file }).load()).products.has('LP1')).toBe(true); // Odoo load
  expect(Object.keys(loadOdooColumns())).toContain('sku');
}

describe('a broken product type blocks the checking jobs only', () => {
  const open = useRulesDb();

  it('scan is refused naming the unit; catalog, Odoo load and seasons keep working', async () => {
    useSource(brokenProfileSource());
    const h = open();
    expect(enqueueUnique(h, 'scan', { handle: 'x' })).toMatchObject({ status: 'rules-invalid', errors: [expect.stringMatching(/^product-types\/lovepop-card › /)] });
    expect(enqueueUnique(h, 'catalog', {}).status).toBe('created');
    await nonCheckingJobsStillRun(h);
  });
});

describe('RULES_STALE (the stored rules cannot be brought up to date): checks stop, the rest uses the last good rules', () => {
  const open = useRulesDb();

  it('the block is shown, scan is refused; catalog, Odoo load and seasons read the database', async () => {
    const h = open();
    expect(ensureRulesSeeded(h)).toMatchObject({ status: 'seeded' });
    const stale = { status: 'blocked', block: rulesImportBlock('RULES_STALE', 'UNIT_SCHEMA_INVALID shared/thresholds: cannot be upgraded'), issues: [] as RuleIssue[] } as const;
    vi.mocked(ensureRulesSeeded).mockReturnValueOnce(stale);
    expect(ensureRulesOnce(h, () => undefined)).toMatchObject({ status: 'blocked', block: { code: 'RULES_STALE' } });
    useSource(createDatabaseRuleSource(h));
    const loaded = loadAllRules();
    expect([loaded.ok, loaded.errors.map((i) => i.code)]).toEqual([false, ['RULES_STALE']]);
    expect(ruleErrorLines(loaded.errors).join('\n')).toMatch(/^rules: Quy tắc đang lưu không dùng được với bản app này[^]*\nStored rules cannot be upgraded: UNIT_SCHEMA_INVALID shared\/thresholds: /);
    expect(enqueueUnique(h, 'scan', { handle: 'x' }).status).toBe('rules-invalid');
    await nonCheckingJobsStillRun(h);
  });
});

describe('no rules at all (RULES_EMPTY)', () => {
  const open = useRulesDb();

  it('every accessor refuses, saying why', () => {
    useSource(createDatabaseRuleSource(open()));
    expect(() => loadOdooColumns()).toThrow(RuleUnitError);
    expect(() => loadCollectionChildren()).toThrow(/^rules: there are no rules in the database/);
  });
});
