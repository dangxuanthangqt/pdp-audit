// applyRuleChangeSet refuses instead of writing half a change: a stale expectedVersion (someone else changed the
// rules), invalid next data, a stored row it cannot read, a source it does not own; and a failure in the middle of the
// write leaves every rule table as it was.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyRuleChangeSet, RuleChangeSetRefused } from '@/lib/rules/history/apply-rule-change-set';
import { REBUILDABLE_RULE_SOURCES } from '@/lib/rules/history/write-rule-change-set';
import { formatIssue } from '@/lib/rules/rule-issue';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { useTempDb } from '../db/helpers/temp-db';
import { realModel, rulesVersion, ruleTablesDump, useRulesDb } from './rule-tables-test-db';

const SYNC = { actor: 'tester', source: 'python-sync' } as const;

function refusal(fn: () => unknown): RuleChangeSetRefused {
  try {
    fn();
  } catch (err) {
    if (err instanceof RuleChangeSetRefused) return err;
    throw err;
  }
  throw new Error('expected RuleChangeSetRefused');
}
const lines = (e: RuleChangeSetRefused) => e.issues.map((i) => `${i.code} ${formatIssue(i)}`);

describe('applyRuleChangeSet refusals', () => {
  const open = useRulesDb();

  it('expectedVersion is checked inside the write transaction: a stale one is refused and writes nothing', () => {
    const h = open();
    expect(applyRuleChangeSet(h, realModel(), { ...SYNC, expectedVersion: 0 }).rulesVersion).toBe(1);
    const next = realModel();
    next.shared.thresholds.old_sku_max = 4000;
    const before = ruleTablesDump(h);
    const e = refusal(() => applyRuleChangeSet(h, next, { ...SYNC, expectedVersion: 0 }));
    expect(lines(e)).toEqual(['RULES_VERSION_CONFLICT rules: the rules changed since they were read (expected version 0, now 1); reload and apply again']);
    expect(ruleTablesDump(h)).toEqual(before);
    expect(applyRuleChangeSet(h, next, { ...SYNC, expectedVersion: 1 }).rulesVersion).toBe(2);
  });

  it('a failure in the middle of the write (history insert) leaves rows, history and version untouched', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    h.sqlite.exec("CREATE TEMP TRIGGER boom BEFORE INSERT ON rule_changes BEGIN SELECT RAISE(ABORT, 'disk full (simulated)'); END");
    const next = realModel();
    next.shared.thresholds.old_sku_max = 4000;
    next.productTypes.pop();
    const before = ruleTablesDump(h);
    expect(() => applyRuleChangeSet(h, next, SYNC)).toThrow(/disk full \(simulated\)/);
    expect(ruleTablesDump(h)).toEqual(before);
  });

  it('invalid next data is refused with every issue (unit + path), nothing written', () => {
    const h = open();
    const next = realModel();
    (next.shared.thresholds as Record<string, unknown>).old_sku_max = 'many';
    next.productTypes.push({ ...next.productTypes[0]!, group: 'card' }); // same configuration twice
    const e = refusal(() => applyRuleChangeSet(h, next, SYNC));
    expect(e.issues.map((i) => [i.code, i.unit, i.path])).toEqual(
      expect.arrayContaining([
        ['UNIT_SCHEMA_INVALID', 'shared/thresholds', 'old_sku_max'],
        ['DUPLICATE_CONFIGURATION', expect.stringMatching(/^product-types\//), 'configuration'],
      ]),
    );
    expect(ruleTablesDump(h)).toEqual([[], [], [], [], undefined]);
  });

  it('a stored row it cannot read is refused (no diff against a guess); the stored row is kept', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    h.sqlite.prepare("update rule_product_types set price_json = '{broken' where slug = 'lovepop-card'").run();
    h.sqlite.prepare("insert into rule_shared(name, value_json, schema_version, updated_at) values ('extra', '{}', 1, 'x')").run();
    const before = ruleTablesDump(h);
    const e = refusal(() => applyRuleChangeSet(h, realModel(), SYNC));
    expect(lines(e)).toEqual([
      expect.stringMatching(/^RULE_STORED_JSON_INVALID product-types\/lovepop-card › price: rule_product_types\.price_json is not valid JSON/),
      'UNIT_SCHEMA_INVALID shared/extra: unknown shared unit; expected one of thresholds, title-keywords, naming, spelling, recipients, odoo-columns, seasons, collection-children',
    ]);
    expect(ruleTablesDump(h)).toEqual(before);
  });

  it('a stored row of a newer schema version is refused (RULE_SCHEMA_TOO_NEW), nothing written', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    h.sqlite.prepare("update rule_shared set schema_version = 2 where name = 'naming'").run();
    const before = ruleTablesDump(h);
    expect(lines(refusal(() => applyRuleChangeSet(h, realModel(), SYNC)))).toEqual([
      'RULE_SCHEMA_TOO_NEW shared/naming: stored with schema version 2, this app writes version 1; update the app',
    ]);
    expect(ruleTablesDump(h)).toEqual(before);
  });

  it('a source other than python-sync, seed, upgrade must name the version it read (expectedVersion)', () => {
    expect(REBUILDABLE_RULE_SOURCES).toEqual(['python-sync', 'seed', 'upgrade']);
    const h = open();
    expect(() => applyRuleChangeSet(h, realModel(), { actor: 'Vi', source: 'ui' as 'seed' })).toThrow(
      /expectedVersion is required for source "ui"/,
    );
    expect(() => applyRuleChangeSet(h, realModel(), { actor: 'Vi', source: 'ui' as 'seed', expectedVersion: 0 })).toThrow(/source/);
    expect(ruleTablesDump(h)).toEqual([[], [], [], [], undefined]);
  });

  it('only python-sync and seed write through here (upgrade is the app own change set); actor is required', () => {
    const h = open();
    expect(() => applyRuleChangeSet(h, realModel(), { actor: 'x', source: 'upgrade' as 'seed' })).toThrow(/source/);
    expect(() => applyRuleChangeSet(h, realModel(), { actor: 'x', source: 'ui' as 'seed' })).toThrow(/source/);
    expect(() => applyRuleChangeSet(h, realModel(), { actor: '', source: 'seed' })).toThrow(/actor/);
    expect(() => applyRuleChangeSet(h, realModel(), { actor: 'x', source: 'seed', expectedVersion: -1 })).toThrow(/expectedVersion/);
    expect(ruleTablesDump(h)).toEqual([[], [], [], [], undefined]);
  });
});

describe('applyRuleChangeSet across two connections (web and worker)', () => {
  const temp = useTempDb();

  it('the version read on one connection is stale once the other wrote: refused, the other write kept', () => {
    const file = path.join(temp.newDir(), 'app.db');
    const web = temp.open(file);
    const worker = temp.open(file);
    applyRuleChangeSet(worker, realModel(), SYNC);
    const read = Number(createDatabaseRuleSource(web).load().version);
    const sync = realModel();
    sync.shared.thresholds.old_sku_max = 4000;
    applyRuleChangeSet(worker, sync, { ...SYNC, expectedVersion: read });
    const edit = realModel();
    edit.shared.thresholds.wreath_new_min = 6000;
    const e = refusal(() => applyRuleChangeSet(web, edit, { ...SYNC, expectedVersion: read }));
    expect(e.code).toBe('RULES_VERSION_CONFLICT');
    expect(rulesVersion(web)).toBe('2');
    expect(createDatabaseRuleSource(web).load().data!.shared.thresholds).toEqual({ old_sku_max: 4000, wreath_new_min: 5000, min_paragraph_words: 12 });
  });
});
