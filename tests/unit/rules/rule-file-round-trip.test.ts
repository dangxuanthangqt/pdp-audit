// The rules interchange file (rules:export JSON): the imported model written and read back is the same model, the
// bytes depend only on the model and the two header values passed in, and the reader (which never writes) refuses a
// file that contradicts itself, a newer format, or a full file missing a shared unit; old unit payloads are upgraded.
import { describe, expect, it } from 'vitest';
import { RULE_SCHEMA_TOO_NEW } from '@/lib/rules/rule-issue';
import { RULE_FILE_FORMAT_TOO_NEW, RULE_FILE_INVALID } from '@/lib/rules/rule-file/rule-file-format';
import { readRuleFile } from '@/lib/rules/rule-file/read-rule-file';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { CURRENT_SCHEMA_VERSION } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { canonicalRuleDump as dump } from '../../helpers/canonical-rule-dump';
import { realModel } from './rule-tables-test-db';

const HEADER = { scope: 'full', rulesVersion: 42, exportedAt: '2026-12-01T10:00:00' } as const;
type FileJson = { units: { unit: string; kind: string; schema_version: number; value: Record<string, unknown> }[] } & Record<string, unknown>;
const fileOf = (): FileJson => JSON.parse(writeRuleFile(realModel(), HEADER)) as FileJson;
const codes = (text: string) => readRuleFile(text).issues.map((i) => i.code);

describe('rule file: write → read', () => {
  it('the imported model comes back unchanged (order included), full scope, 80 units', () => {
    const model = realModel();
    const res = readRuleFile(writeRuleFile(model, HEADER));
    expect(res.issues).toEqual([]);
    expect([res.scope, res.rulesVersion, res.units.length]).toEqual(['full', 42, 80]);
    expect(res.data).toStrictEqual(model);
    expect(dump(res.data)).toEqual(dump(model));
  });

  it('same model and header values → the same bytes; header first, product types by slug, then the 8 shared units', () => {
    const text = writeRuleFile(realModel(), HEADER);
    expect(writeRuleFile(realModel(), HEADER)).toBe(text);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.startsWith('{\n  "format": "pdp-audit-rules",\n  "format_version": 1,\n  "scope": "full",\n  "exported_at": "2026-12-01T10:00:00",\n  "rules_version": 42,\n')).toBe(true);
    const units = (JSON.parse(text) as FileJson).units;
    expect(units[0]).toMatchObject({ unit: 'product-types/advent-calendar', kind: 'product-type', schema_version: 1 });
    expect(units.slice(72).map((u) => u.unit)).toEqual(['thresholds', 'title-keywords', 'naming', 'spelling', 'recipients', 'odoo-columns', 'seasons', 'collection-children'].map((n) => `shared/${n}`));
    expect(Object.keys(units[1]!.value)).toEqual(['configuration', 'group', 'audited', 'price', 'name', 'notes', 'decision']); // schema order
  });

  it('a partial file with only shared/thresholds reads as 1 unit and no whole model', () => {
    const file = fileOf();
    const res = readRuleFile(JSON.stringify({ ...file, scope: 'partial', units: file.units.filter((u) => u.unit === 'shared/thresholds') }));
    expect(res.issues).toEqual([]);
    expect([res.scope, res.units.map((u) => u.unit), res.data]).toEqual(['partial', ['shared/thresholds'], null]);
  });
});

describe('rule file: refused', () => {
  it('a repeated unit, a kind that does not match the unit, a product type under another slug', () => {
    const file = fileOf();
    expect(codes(JSON.stringify({ ...file, units: [...file.units, file.units[0]] }))).toContain(RULE_FILE_INVALID);
    const wrongKind = file.units.map((u) => (u.unit === 'shared/seasons' ? { ...u, kind: 'thresholds' } : u));
    expect(readRuleFile(JSON.stringify({ ...file, units: wrongKind })).issues).toContainEqual(expect.objectContaining({ code: RULE_FILE_INVALID, unit: 'shared/seasons' }));
    const wrongSlug = file.units.map((u, i) => (i === 0 ? { ...u, unit: 'product-types/advent-calendar-x' } : u));
    expect(readRuleFile(JSON.stringify({ ...file, units: wrongSlug })).issues.map((i) => i.message).join()).toMatch(/product-types\/advent-calendar\b/);
  });

  it('a full file without one shared unit; another format; format_version 2 (too new, nothing else read)', () => {
    const file = fileOf();
    const res = readRuleFile(JSON.stringify({ ...file, units: file.units.filter((u) => u.unit !== 'shared/spelling') }));
    expect(res.issues).toContainEqual(expect.objectContaining({ code: RULE_FILE_INVALID, unit: 'shared/spelling' }));
    expect(res.data).toBeNull();
    expect(codes(JSON.stringify({ ...file, format: 'something-else' }))).toEqual([RULE_FILE_INVALID]);
    expect(codes(JSON.stringify({ ...file, format_version: 2 }))).toEqual([RULE_FILE_FORMAT_TOO_NEW]);
    expect(codes('not json')).toEqual([RULE_FILE_INVALID]);
  });

  it('a unit newer than this app: RULE_SCHEMA_TOO_NEW for that unit', () => {
    const file = fileOf();
    const units = file.units.map((u) => (u.unit === 'shared/thresholds' ? { ...u, schema_version: CURRENT_SCHEMA_VERSION.thresholds + 1 } : u));
    expect(readRuleFile(JSON.stringify({ ...file, units })).issues).toContainEqual(expect.objectContaining({ code: RULE_SCHEMA_TOO_NEW, unit: 'shared/thresholds' }));
  });
});

describe('rule file: old unit payloads are upgraded on read', () => {
  it('a v1 unit with a (test) step v1 → v2 reads as v2', () => {
    const file = fileOf();
    const units = file.units.map((u) => {
      if (u.unit !== 'shared/thresholds') return u;
      const { old_sku_max, ...rest } = u.value;
      return { ...u, value: { ...rest, old_max: old_sku_max } }; // the v1 shape of this test
    });
    const rename = (p: unknown) => {
      const { old_max, ...rest } = p as Record<string, unknown>;
      return { old_sku_max: old_max, ...rest };
    };
    const schema = { steps: [{ kind: 'thresholds' as const, from: 1, to: 2, upgrade: rename }], versions: { ...CURRENT_SCHEMA_VERSION, thresholds: 2 } };
    const res = readRuleFile(JSON.stringify({ ...file, units }), schema);
    expect(res.issues).toEqual([]);
    const unit = res.units.find((u) => u.unit === 'shared/thresholds')!;
    expect([unit.schemaVersion, (unit.value as { old_sku_max: number }).old_sku_max]).toEqual([2, 5000]);
    expect(res.data!.shared.thresholds.old_sku_max).toBe(5000);
  });
});
