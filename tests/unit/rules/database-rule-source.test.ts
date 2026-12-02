// The database rule source: one read transaction, each row checked on its own (JSON, slug, schema version, unit
// schema) with the unit and the field in the issue, older rows upgraded in memory only, empty tables → RULES_EMPTY.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { DEFAULT_RULE_SCHEMA } from '@/lib/rules/history/rule-rows-mapping';
import { formatIssue } from '@/lib/rules/rule-issue';
import type { RuleUpgradeStep } from '@/lib/rules/schema-upgrades/rule-upgrade-steps';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { realModel, ruleTablesDump, useRulesDb } from './rule-tables-test-db';

const lines = (issues: readonly { code: string; unit: string; path: string; message: string }[]) => issues.map((i) => `${i.code} ${formatIssue(i)}`);
const seeded = (open: () => DbHandle) => {
  const h = open();
  applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'seed' });
  return h;
};
const sql = (h: DbHandle, text: string) => h.sqlite.prepare(text).run();

/** Fake shared/thresholds v1 → v2: v1 called the field `old_sku_limit`. */
const renameStep: RuleUpgradeStep = {
  kind: 'thresholds',
  from: 1,
  to: 2,
  upgrade: (p) => {
    const { old_sku_limit, ...rest } = p as Record<string, unknown>;
    return { ...rest, old_sku_max: old_sku_limit };
  },
};
const atV2 = { steps: [renameStep], versions: { ...DEFAULT_RULE_SCHEMA.versions, thresholds: 2 } };

describe('createDatabaseRuleSource', () => {
  const open = useRulesDb();

  it('empty tables: RULES_EMPTY blocks, no data, version 0', () => {
    const snap = createDatabaseRuleSource(open()).load();
    expect(snap.data).toBeNull();
    expect(snap.version).toBe('0');
    expect(lines(snap.issues)).toEqual([
      'RULES_EMPTY rules: there are no rules in the database. Ask the developer, or restore the latest backup (developer: an empty database is filled from rules/rules-seed.json at the next start)',
    ]);
  });

  it('8 shared units but no product type: a warning (not blocking), the data stays usable', () => {
    const h = seeded(open);
    sql(h, 'delete from rule_product_types');
    const snap = createDatabaseRuleSource(h).load();
    expect(snap.issues.map((i) => [i.severity, `${i.code} ${formatIssue(i)}`])).toEqual([
      ['warning', 'RULES_NO_PRODUCT_TYPES rules: no product type in the database: every product will be checked without its product type rules'],
    ]);
    expect(snap.data!.productTypes).toEqual([]);
    expect(Object.keys(snap.data!.shared)).toHaveLength(8);
  });

  it('version is read with the data and equals the signature; it moves with each change set', () => {
    const h = seeded(open);
    const source = createDatabaseRuleSource(h);
    expect([source.kind, source.signature(), source.load().version]).toEqual(['database', '1', '1']);
    expect(source.id).toMatch(/^database::memory:#\d+$/);
    expect(createDatabaseRuleSource(h).id).toBe(source.id); // same connection, same database
    expect(createDatabaseRuleSource(open()).id).not.toBe(source.id); // another in-memory database
    const next = realModel();
    next.shared.thresholds.old_sku_max = 4000;
    applyRuleChangeSet(h, next, { actor: 'tester', source: 'python-sync' });
    expect([source.signature(), source.load().version, source.load().data!.shared.thresholds.old_sku_max]).toEqual(['2', '2', 4000]);
  });

  it('the snapshot is frozen and names where each unit is stored', () => {
    const snap = createDatabaseRuleSource(seeded(open)).load();
    expect(Object.isFrozen(snap.data!.productTypes[0])).toBe(true);
    expect(snap.origins['product-types/lovepop-card']).toBe('rule_product_types "Lovepop Card"');
    expect(snap.origins['shared/seasons']).toBe('rule_shared "seasons"');
  });

  it('broken JSON in one product type: a blocking issue at that unit and field; every other unit still parses', () => {
    const h = seeded(open);
    sql(h, "update rule_product_types set price_json = '{\"method\": ' where slug = 'lovepop-card'");
    const snap = createDatabaseRuleSource(h).load();
    expect(snap.data).toBeNull();
    expect(snap.issues.map((i) => [i.code, i.unit, i.path])).toEqual([['RULE_STORED_JSON_INVALID', 'product-types/lovepop-card', 'price']]);
    expect(snap.units.productTypes).toHaveLength(71);
    expect(Object.keys(snap.units.shared)).toHaveLength(8);
  });

  it('valid JSON of a wrong shape: the unit schema reports the field path', () => {
    const h = seeded(open);
    sql(h, `update rule_shared set value_json = json_set(value_json, '$.occasions[0].keywords', 'christmas') where name = 'seasons'`);
    sql(h, "update rule_product_types set audited = 2 where slug = 'lovepop-card'");
    expect(createDatabaseRuleSource(h).load().issues.map((i) => [i.code, i.unit, i.path])).toEqual([
      ['UNIT_SCHEMA_INVALID', 'product-types/lovepop-card', 'audited'],
      ['UNIT_SCHEMA_INVALID', 'shared/seasons', 'occasions[occasion=Thanksgiving].keywords'],
    ]);
  });

  it('a hand edit that breaks the row itself: slug not matching, decision in the wrong column, unknown or missing shared unit', () => {
    const h = seeded(open);
    sql(h, "update rule_product_types set slug = 'other-card' where slug = 'lovepop-card'");
    sql(h, `update rule_shared set value_json = json_set(value_json, '$.decision', json('{"decided_by":"x","source":"y"}')) where name = 'naming'`);
    sql(h, "update rule_shared set name = 'season' where name = 'seasons'");
    expect(lines(createDatabaseRuleSource(h).load().issues)).toEqual([
      'UNIT_SCHEMA_INVALID product-types/other-card › configuration: the stored slug "other-card" does not match the configuration (expected "lovepop-card")',
      'UNIT_SCHEMA_INVALID shared/naming › decision: the unit decision is stored in decision_json, not in value_json',
      expect.stringMatching(/^UNIT_SCHEMA_INVALID shared\/season: unknown shared unit/),
      'UNIT_SCHEMA_INVALID shared/seasons: missing shared unit',
    ]);
  });

  it('a row written by a newer app blocks (RULE_SCHEMA_TOO_NEW), checked before the unit schema', () => {
    const h = seeded(open);
    sql(h, "update rule_shared set schema_version = 2, value_json = '{\"new_shape\": true}' where name = 'thresholds'");
    expect(lines(createDatabaseRuleSource(h).load().issues)).toEqual([
      'RULE_SCHEMA_TOO_NEW shared/thresholds: stored with schema version 2, this app reads up to version 1; update the app',
    ]);
  });

  it('an older row is upgraded in memory (v1 → v2), the database is not changed', () => {
    const h = seeded(open);
    sql(h, `update rule_shared set value_json = '{"old_sku_limit":4000,"wreath_new_min":5000}' where name = 'thresholds'`);
    const before = ruleTablesDump(h);
    const snap = createDatabaseRuleSource(h, atV2).load();
    expect(snap.issues).toEqual([]);
    expect(snap.data!.shared.thresholds).toEqual({ old_sku_max: 4000, wreath_new_min: 5000, decision: realModel().shared.thresholds.decision });
    expect(ruleTablesDump(h)).toEqual(before);
  });
});

describe('createModelRuleSource', () => {
  it('holds a frozen copy in slug order, constant version, no issues', () => {
    const data = realModel();
    data.productTypes.reverse();
    const source = createModelRuleSource(data);
    const snap = source.load();
    expect([source.kind, source.signature(), snap.version, snap.issues]).toEqual(['model', '1', '1', []]);
    expect(source.id).toMatch(/^model:\d+$/);
    const slugs = snap.data!.productTypes.map((p) => productTypeSlug(p.configuration));
    expect(slugs).toEqual([...slugs].sort(compareSlugs));
    expect(slugs).toHaveLength(72);
    expect(Object.isFrozen(snap.data!.shared.seasons)).toBe(true);
    data.shared.thresholds.old_sku_max = 1;
    expect(snap.data!.shared.thresholds.old_sku_max).toBe(5000);
    expect(source.load()).toBe(snap);
  });
});
