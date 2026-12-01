// upgradeStoredRules rewrites rows of an older schema version in ONE transaction as ONE `upgrade` change set; the
// history keeps the payload as it was stored (old_schema_version = 1); nothing old → nothing done; a newer or a failing
// row → nothing written at all. applyRuleChangeSet refuses while an older row is left.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet, RuleChangeSetRefused } from '@/lib/rules/history/apply-rule-change-set';
import { DEFAULT_RULE_SCHEMA } from '@/lib/rules/history/rule-rows-mapping';
import { formatIssue } from '@/lib/rules/rule-issue';
import type { RuleUpgradeStep } from '@/lib/rules/schema-upgrades/rule-upgrade-steps';
import { upgradeStoredRules } from '@/lib/rules/schema-upgrades/upgrade-stored-rules';
import { changeRows, count, realModel, rulesVersion, ruleTablesDump, useRulesDb } from './rule-tables-test-db';

const renameStep: RuleUpgradeStep = {
  kind: 'thresholds',
  from: 1,
  to: 2,
  upgrade: (p) => {
    const { old_sku_limit, ...rest } = p as Record<string, unknown>;
    return { ...rest, old_sku_max: old_sku_limit };
  },
};
const schema = (steps: RuleUpgradeStep[], bump: Partial<typeof DEFAULT_RULE_SCHEMA.versions>) => ({
  steps,
  versions: { ...DEFAULT_RULE_SCHEMA.versions, ...bump },
});
const AT_V2 = schema([renameStep], { thresholds: 2 });

/** Seeded database whose thresholds row is a v1 payload of the old shape. */
function withOldThresholds(open: () => DbHandle): DbHandle {
  const h = open();
  applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'seed' });
  h.sqlite.prepare(`update rule_shared set value_json = '{"old_sku_limit":4000,"wreath_new_min":5000}' where name = 'thresholds'`).run();
  return h;
}
const thresholdsRow = (h: DbHandle) => h.sqlite.prepare("select value_json, schema_version from rule_shared where name = 'thresholds'").get();

describe('upgradeStoredRules', () => {
  const open = useRulesDb();

  it('v1 row + step → stored as v2 in one upgrade change set; history keeps the v1 payload with its version', () => {
    const h = withOldThresholds(open);
    const res = upgradeStoredRules(h, AT_V2, { at: '2026-12-01T11:00:00' });
    expect(res).toEqual({ changeSetId: 2, upgraded: ['shared/thresholds'], issues: [] });
    expect(thresholdsRow(h)).toEqual({ value_json: '{"old_sku_max":4000,"wreath_new_min":5000}', schema_version: 2 });
    expect(h.sqlite.prepare('select actor, source, reason from rule_change_sets where id = 2').get()).toEqual({
      actor: 'app',
      source: 'upgrade',
      reason: 'Nâng cấu trúc lưu quy tắc: shared/thresholds 1 → 2',
    });
    expect(changeRows(h, 2)).toEqual([
      { change_set_id: 2, unit: 'shared/thresholds', path: 'old_sku_limit', old_json: '4000', new_json: null, old_schema_version: 1, new_schema_version: null, old_position: null, new_position: null },
      { change_set_id: 2, unit: 'shared/thresholds', path: 'old_sku_max', old_json: null, new_json: '4000', old_schema_version: null, new_schema_version: 2, old_position: null, new_position: null },
    ]);
    expect(rulesVersion(h)).toBe('2');
  });

  it('runs once: a second run finds nothing old and writes nothing', () => {
    const h = withOldThresholds(open);
    upgradeStoredRules(h, AT_V2);
    const sets = count(h, 'rule_change_sets');
    expect(upgradeStoredRules(h, AT_V2)).toEqual({ changeSetId: null, upgraded: [], issues: [] });
    expect([count(h, 'rule_change_sets'), rulesVersion(h)]).toEqual([sets, '2']);
  });

  it('a row newer than the app (v3 while the app is at 2): RULE_SCHEMA_TOO_NEW, nothing written, old rows included', () => {
    const h = withOldThresholds(open);
    h.sqlite.prepare("update rule_shared set schema_version = 3 where name = 'naming'").run();
    const before = ruleTablesDump(h);
    const res = upgradeStoredRules(h, schema([renameStep], { thresholds: 2, naming: 2 }));
    expect(res.changeSetId).toBeNull();
    expect(res.issues.map((i) => `${i.code} ${formatIssue(i)}`)).toEqual([
      'RULE_SCHEMA_TOO_NEW shared/naming: stored with schema version 3, this app reads up to version 2; update the app',
    ]);
    expect(ruleTablesDump(h)).toEqual(before);
  });

  it('the second row fails its step: the first row is not changed either', () => {
    const h = withOldThresholds(open);
    const failing: RuleUpgradeStep = { kind: 'naming', from: 1, to: 2, upgrade: () => { throw new Error('bad naming payload'); } };
    const before = ruleTablesDump(h);
    const res = upgradeStoredRules(h, schema([renameStep, failing], { thresholds: 2, naming: 2 }));
    expect(res.issues.map((i) => `${i.code} ${formatIssue(i)}`)).toEqual([
      'RULE_SCHEMA_UNKNOWN shared/naming: upgrade step 1 → 2 failed: bad naming payload',
    ]);
    expect(ruleTablesDump(h)).toEqual(before);
    expect(thresholdsRow(h)).toEqual({ value_json: '{"old_sku_limit":4000,"wreath_new_min":5000}', schema_version: 1 });
  });

  it('applyRuleChangeSet refuses while a row is older (RULES_NEED_UPGRADE), and writes after the upgrade', () => {
    const h = withOldThresholds(open);
    const next = realModel();
    let refused: unknown;
    try {
      applyRuleChangeSet(h, next, { actor: 'tester', source: 'python-sync' }, AT_V2);
    } catch (err) {
      refused = err;
    }
    expect(refused).toBeInstanceOf(RuleChangeSetRefused);
    expect((refused as RuleChangeSetRefused).issues.map((i) => `${i.code} ${formatIssue(i)}`)).toEqual([
      'RULES_NEED_UPGRADE shared/thresholds: stored with schema version 1, current is 2: run upgradeStoredRules first',
    ]);
    upgradeStoredRules(h, AT_V2);
    next.shared.thresholds.old_sku_max = 4500;
    const res = applyRuleChangeSet(h, next, { actor: 'tester', source: 'python-sync' }, AT_V2);
    expect(res.changes.map((c) => [c.unit, c.path, c.old, c.new, c.oldSchemaVersion, c.newSchemaVersion])).toEqual([
      ['shared/thresholds', 'old_sku_max', 4000, 4500, 2, 2],
      ['shared/thresholds', 'min_paragraph_words', undefined, 12, null, 2],
    ]);
  });

  it('product type rows are rewritten column by column; a step with no visible change still records the unit', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'seed' });
    const addNote: RuleUpgradeStep = { kind: 'product-type', from: 1, to: 2, upgrade: (p) => ({ ...(p as object), notes: ['v2'] }) };
    const same: RuleUpgradeStep = { kind: 'spelling', from: 1, to: 2, upgrade: (p) => p };
    const res = upgradeStoredRules(h, schema([addNote, same], { 'product-type': 2, spelling: 2 }));
    expect(res.upgraded).toHaveLength(73);
    expect(h.sqlite.prepare("select notes_json, schema_version from rule_product_types where slug = 'lovepop-card'").get()).toEqual({
      notes_json: '["v2"]',
      schema_version: 2,
    });
    const spelling = changeRows(h, res.changeSetId!).filter((c) => c.unit === 'shared/spelling');
    expect(spelling.map((c) => [c.path, c.old_schema_version, c.new_schema_version])).toEqual([['', 1, 2]]);
  });
});
