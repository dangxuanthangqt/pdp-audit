import { describe, expect, it } from 'vitest';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { CURRENT_SCHEMA_VERSION, RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { RULE_UPGRADE_STEPS, type RuleUpgradeStep } from '@/lib/rules/schema-upgrades/rule-upgrade-steps';
import { upgradePayload } from '@/lib/rules/schema-upgrades/upgrade-rule-payload';

const lines = (r: { issues: RuleIssue[] } | object) => ('issues' in r ? r.issues.map((i) => `${i.code} ${formatIssue(i)}`) : []);

/** Fake v1 → v2 of shared/thresholds: v1 called the field `old_sku_limit`. */
const renameStep: RuleUpgradeStep = {
  kind: 'thresholds',
  from: 1,
  to: 2,
  upgrade: (p) => {
    const { old_sku_limit, ...rest } = p as Record<string, unknown>;
    return { ...rest, old_sku_max: old_sku_limit };
  },
};
const atV2 = { currentVersion: 2 };

describe('upgradePayload: runs the steps of the kind from the stored version, then parses with the current schema', () => {
  it('upgrades v1 to v2 with a step that renames a field', () => {
    expect(upgradePayload('thresholds', 1, { old_sku_limit: 4000, wreath_new_min: 5000 }, [renameStep], atV2)).toEqual({
      version: 2,
      payload: { old_sku_max: 4000, wreath_new_min: 5000 },
    });
  });

  it('is idempotent: a v2 payload goes through unchanged', () => {
    const once = upgradePayload('thresholds', 1, { old_sku_limit: 4000 }, [renameStep], atV2);
    if (!('payload' in once)) throw new Error(lines(once).join('\n'));
    expect(upgradePayload('thresholds', 2, once.payload, [renameStep], atV2)).toEqual(once);
  });

  it('never changes the stored payload, even when a step mutates its argument', () => {
    const stored = { old_sku_limit: 4000 };
    const mutating: RuleUpgradeStep = { ...renameStep, upgrade: (p) => Object.assign(p as object, { old_sku_max: 1, old_sku_limit: undefined }) };
    upgradePayload('thresholds', 1, stored, [mutating], atV2);
    expect(stored).toEqual({ old_sku_limit: 4000 });
  });

  it('refuses a payload written by a newer app (RULE_SCHEMA_TOO_NEW)', () => {
    expect(lines(upgradePayload('thresholds', 3, {}, [renameStep], atV2))).toEqual([
      'RULE_SCHEMA_TOO_NEW shared/thresholds: stored with schema version 3, this app reads up to version 2; update the app',
    ]);
  });

  it.each<[string, number, readonly RuleUpgradeStep[], number, string]>([
    ['a gap in the steps', 1, [renameStep], 3, 'RULE_SCHEMA_UNKNOWN shared/thresholds: no upgrade step from schema version 2 to 3'],
    ['no step at all', 1, [], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: no upgrade step from schema version 1 to 2'],
    ['a step of another kind', 1, [{ ...renameStep, kind: 'naming' }], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: no upgrade step from schema version 1 to 2'],
    ['two steps from one version', 1, [renameStep, renameStep], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: 2 upgrade steps from schema version 1; expected one'],
    ['a step that skips a version', 1, [{ ...renameStep, to: 3 }], 3, 'RULE_SCHEMA_UNKNOWN shared/thresholds: the upgrade step from schema version 1 goes to 3; expected 2'],
    ['version 0', 0, [renameStep], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: schema version 0 is not a whole number >= 1'],
    ['version 1.5', 1.5, [renameStep], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: schema version 1.5 is not a whole number >= 1'],
    ['version NaN', Number.NaN, [renameStep], 2, 'RULE_SCHEMA_UNKNOWN shared/thresholds: schema version NaN is not a whole number >= 1'],
  ])('unknown version: %s (RULE_SCHEMA_UNKNOWN)', (_name, version, steps, current, want) => {
    expect(lines(upgradePayload('thresholds', version, { old_sku_limit: 1 }, steps, { currentVersion: current }))).toEqual([want]);
  });

  it('reports a step that throws instead of crashing the reader', () => {
    const broken: RuleUpgradeStep = { ...renameStep, upgrade: () => { throw new Error('boom'); } };
    expect(lines(upgradePayload('thresholds', 1, {}, [broken], atV2))).toEqual([
      'RULE_SCHEMA_UNKNOWN shared/thresholds: upgrade step 1 → 2 failed: boom',
    ]);
  });

  it('reports what the current schema rejects after the steps, with the path', () => {
    expect(lines(upgradePayload('thresholds', 1, { old_sku_limit: 'x' }, [renameStep], atV2))).toEqual([
      'UNIT_SCHEMA_INVALID shared/thresholds › old_sku_max: Invalid input: expected number, received string',
    ]);
  });

  it('names the product type unit from its configuration, or from the key the caller passes', () => {
    const bad = { configuration: 'Lovepop Card', group: 'card', audited: 'yes' };
    expect(lines(upgradePayload('product-type', 1, bad))).toEqual([
      'UNIT_SCHEMA_INVALID product-types/lovepop-card › audited: Invalid input: expected boolean, received string',
    ]);
    expect(lines(upgradePayload('product-type', 9, bad, RULE_UPGRADE_STEPS, { unit: 'product-types/row-7' }))[0]).toMatch(/^RULE_SCHEMA_TOO_NEW product-types\/row-7: /);
  });

  it('today: every kind is at its current version with the real (empty) steps', () => {
    const ok = upgradePayload('seasons', CURRENT_SCHEMA_VERSION.seasons, { occasions: [{ occasion: 'Easter', rule: 'easter' }] });
    expect(ok).toEqual({ version: 1, payload: { occasions: [{ occasion: 'Easter', rule: 'easter' }] } });
  });
});

describe('the real upgrade steps (guard for future steps)', () => {
  it('every kind has a whole current version >= 1', () => {
    expect(Object.keys(CURRENT_SCHEMA_VERSION).sort()).toEqual([...RULE_UNIT_KINDS].sort());
    for (const kind of RULE_UNIT_KINDS) expect(Number.isInteger(CURRENT_SCHEMA_VERSION[kind]) && CURRENT_SCHEMA_VERSION[kind] >= 1, kind).toBe(true);
  });

  it('per kind, the steps go 1 → 2 → … → current, one step per version, each to the next version', () => {
    for (const kind of RULE_UNIT_KINDS) {
      const steps = RULE_UPGRADE_STEPS.filter((s) => s.kind === kind);
      const want = Array.from({ length: CURRENT_SCHEMA_VERSION[kind] - 1 }, (_, i) => [i + 1, i + 2]);
      expect(steps.map((s) => [s.from, s.to]), kind).toEqual(want);
    }
    expect(RULE_UPGRADE_STEPS.every((s) => (RULE_UNIT_KINDS as readonly string[]).includes(s.kind))).toBe(true);
  });
});
