// The process cache of loadAllRules (phase 06, review W4/W5): keyed by (source id, rules version read with the data).
// Same key → the very same frozen objects; a change set written through ANOTHER connection to the same database file
// (the worker vs the web, WAL) → a new object on the next call; an explicit source never uses the cache; the checkers
// get all their parts from one reading even when the source changes between two reads.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { loadCheckRules } from '@/lib/checks/context';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { clearRulesCache, loadAllRules } from '@/lib/rules/load-all-rules';
import { loadSettings } from '@/lib/rules/rule-sets';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';
import { importedModel } from '../../fixtures/rules-standard/broken-unit';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { useRulesDb } from './rule-tables-test-db';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-cache-db-'));
const handles: DbHandle[] = [];
afterEach(() => {
  setDefaultRuleSourceForTests(importedRuleSource);
  clearRulesCache();
  handles.splice(0).forEach(closeHandle);
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const withOldSkuMax = (n: number) => {
  const model = importedModel();
  model.shared.thresholds.old_sku_max = n;
  return model;
};

describe('loadAllRules process cache', () => {
  const open = useRulesDb();

  it('same rules version → the same frozen objects; a new change set → new objects', () => {
    const h = open();
    applyRuleChangeSet(h, withOldSkuMax(5000), { actor: 'tester', source: 'seed' });
    setDefaultRuleSourceForTests(() => createDatabaseRuleSource(h));
    const first = loadAllRules();
    expect(loadAllRules()).toBe(first);
    expect(loadSettings()).toBe(first.files.settings);
    expect(Object.isFrozen(first.files.settings)).toBe(true);
    applyRuleChangeSet(h, withOldSkuMax(6000), { actor: 'tester', source: 'seed' });
    const second = loadAllRules();
    expect(second).not.toBe(first);
    expect([second.version, second.files.settings?.old_sku_max, first.files.settings?.old_sku_max]).toEqual(['2', 6000, 5000]);
    expect(loadSettings()).toBe(second.files.settings);
  });

  it('two connections to one database file (WAL): a write through B is seen by the next read through A', () => {
    const file = path.join(dir, 'two-handles.db');
    const a = openDatabase(file);
    const b = openDatabase(file);
    handles.push(a, b);
    applyRuleChangeSet(a, withOldSkuMax(5000), { actor: 'web', source: 'seed' });
    setDefaultRuleSourceForTests(() => createDatabaseRuleSource(a));
    const before = loadAllRules();
    expect(loadAllRules()).toBe(before);
    applyRuleChangeSet(b, withOldSkuMax(4000), { actor: 'worker', source: 'seed' });
    const after = loadAllRules();
    expect(after).not.toBe(before);
    expect([after.version, after.files.settings?.old_sku_max]).toEqual(['2', 4000]);
  });

  it('an explicit source never uses (nor fills) the process cache', () => {
    const cached = loadAllRules();
    const source = createModelRuleSource(withOldSkuMax(7000));
    const explicit = loadAllRules({ source });
    expect(loadAllRules({ source })).not.toBe(explicit);
    expect(explicit.files.settings?.old_sku_max).toBe(7000);
    expect(loadAllRules()).toBe(cached);
    expect(cached.files.settings?.old_sku_max).toBe(5000);
  });

  it('loadCheckRules takes every part from ONE reading, even when the source changes between two reads', () => {
    const v1 = createModelRuleSource(withOldSkuMax(5000)).load();
    const v2 = createModelRuleSource(withOldSkuMax(6000)).load();
    let reads = 0;
    let signature = 0;
    const flipping: RuleSource = {
      kind: 'model',
      id: 'model:flipping',
      signature: () => `moved-${++signature}`, // a writer between every two reads: never the version last read
      load: () => (++reads % 2 ? v1 : { ...v2, version: '2' }),
    };
    setDefaultRuleSourceForTests(() => flipping);
    for (let i = 0; i < 4; i++) {
      const rules = loadCheckRules();
      expect(rules.description.old_sku_max).toBe(rules.priceSettings.old_sku_max);
    }
    expect(reads).toBe(4);
  });
});
