// The JSON Schema of the rules interchange file (plan 261202-0025 phase 01): generated from the unit schemas
// themselves (never written by hand), byte-stable (a unit schema change without a new snapshot fails here), and
// accepting every file rules:export writes. Constraints JSON Schema cannot say are listed in `x-rules`, each with the
// sentence key the screens show, and each one really raised by the unit schema with that message.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FIELD_RULES } from '@/lib/rules/edit/field-rules';
import { ruleFileJsonSchema } from '@/lib/rules/edit/rule-file-json-schema';
import { RULE_FILE_FORMAT_VERSION } from '@/lib/rules/rule-file/rule-file-format';
import { CURRENT_SCHEMA_VERSION, RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { SHARED_UNIT_SCHEMAS } from '@/lib/rules/standard/schemas-shared';
import { entryOf, realFileJson, type FileJson } from './rules-edit-fixtures';

type Json = Record<string, unknown>;
const schema = () => ruleFileJsonSchema() as Json;
const validator = () => z.fromJSONSchema(schema() as Parameters<typeof z.fromJSONSchema>[0]);
const accepts = (file: unknown) => validator().safeParse(file).success;
const withUnit = (file: FileJson, unit: string, change: (e: FileJson['units'][number]) => unknown): FileJson => ({
  ...file,
  units: file.units.map((u) => (u.unit === unit ? (change(structuredClone(u)) as FileJson['units'][number]) : u)),
});

describe('ruleFileJsonSchema', () => {
  it('is byte-stable (snapshot): changing a unit schema without updating the snapshot fails', async () => {
    const text = `${JSON.stringify(ruleFileJsonSchema(), null, 2)}\n`;
    await expect(text).toMatchFileSnapshot('./__snapshots__/rule-file-json-schema.json');
  });

  it('is JSON Schema 2020-12 whose $id names the format version and the total of the unit schema versions', () => {
    const s = schema();
    const total = Object.values(CURRENT_SCHEMA_VERSION).reduce((a, b) => a + b, 0);
    expect(s.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(s.$id).toBe(`urn:pdp-audit-rules:format-${RULE_FILE_FORMAT_VERSION}:schemas-${total}`);
    expect(s['x-schema-versions']).toEqual(CURRENT_SCHEMA_VERSION);
    expect((s.properties as Json).format).toEqual({ type: 'string', const: 'pdp-audit-rules' });
  });

  it('one entry shape per unit kind, its schema_version the current one', () => {
    const items = ((schema().properties as Json).units as Json).items as Json;
    const branches = items.oneOf as Json[];
    const kinds = branches.map((b) => ((b.properties as Json).kind as Json).const);
    expect(kinds).toEqual([...RULE_UNIT_KINDS]);
    for (const b of branches) {
      const kind = ((b.properties as Json).kind as Json).const as keyof typeof CURRENT_SCHEMA_VERSION;
      expect(((b.properties as Json).schema_version as Json).const, kind).toBe(CURRENT_SCHEMA_VERSION[kind]);
    }
  });

  it('accepts the file rules:export writes for the real rules (all 80 units)', () => {
    const file = realFileJson();
    expect(file.units).toHaveLength(80);
    const res = validator().safeParse(file);
    expect(res.success, JSON.stringify(res.error?.issues.slice(0, 3))).toBe(true);
  });

  it('refuses an unknown field, a value outside its list, a newer schema version, a kind that is not the unit', () => {
    const file = realFileJson();
    expect(accepts(withUnit(file, 'product-types/lovepop-card', (e) => ({ ...e, value: { ...e.value, colour: 'red' } })))).toBe(false);
    expect(accepts(withUnit(file, 'product-types/lovepop-card', (e) => ({ ...e, value: { ...e.value, group: 'cards' } })))).toBe(false);
    expect(accepts(withUnit(file, 'shared/thresholds', (e) => ({ ...e, schema_version: 2 })))).toBe(false);
    expect(accepts(withUnit(file, 'shared/seasons', (e) => ({ ...e, unit: 'shared/thresholds' })))).toBe(false);
    expect(accepts({ ...file, format_version: 2 })).toBe(false);
    expect(accepts(withUnit(file, 'product-types/lovepop-card', (e) => e))).toBe(true);
    expect(entryOf(file, 'shared/seasons').kind).toBe('seasons');
  });

  it('nothing was left unrepresented: no empty schema `{}` anywhere (an unrepresentable type would throw)', () => {
    const empty: string[] = [];
    const walk = (node: unknown, at: string): void => {
      if (node === null || typeof node !== 'object') return;
      if (!Array.isArray(node) && Object.keys(node).length === 0 && !at.endsWith('x-schema-versions')) empty.push(at);
      for (const [k, v] of Object.entries(node)) walk(v, `${at}/${k}`);
    };
    walk(schema(), '#');
    expect(empty).toEqual([]);
  });

  it('x-rules lists every constraint JSON Schema cannot express, with its sentence key', () => {
    const rules = schema()['x-rules'] as { rule: string; at: string[]; sentenceKey: string }[];
    const expected = FIELD_RULES.filter((r) => !r.expressible).map((r) => r.id);
    expect(rules.map((r) => r.rule)).toEqual(expected);
    expect(expected).toEqual(['nameOneSource', 'configurationNeedsLetterOrDigit', 'notAuditedNoPrice', 'notAuditedNoName', 'mapKeyNotNumber']);
    for (const r of rules) expect(r.sentenceKey).toBe(`ruleIssues.field.${r.rule}`);
  });

  it('each field rule message is really raised by the unit schema (a changed message fails here)', () => {
    const base = { configuration: 'Test Card', group: 'card', audited: true };
    const raised = [
      ...(ProductType.safeParse({ ...base, name: { patterns: ['x'], rule: 'pass_all' } }).error?.issues ?? []),
      ...(ProductType.safeParse({ ...base, configuration: '™' }).error?.issues ?? []),
      ...(ProductType.safeParse({ ...base, audited: false, price: { method: 'fixed', prices: {} }, name: { rule: 'pass_all' } }).error?.issues ?? []),
      ...(SHARED_UNIT_SCHEMAS.naming.safeParse({ pattern_sets: { '3': { patterns: ['x'] }, '': { patterns: ['y'] } } }).error?.issues ?? []),
      ...(ProductType.safeParse({ ...base, price: { method: 'fixed', prices: { non_license: 'twelve' } } }).error?.issues ?? []),
      ...(ProductType.safeParse({ ...base, price: { method: 'pack', packs: [{ name: 'p', size: 2, non_license: 'x', license: 1 }] } }).error?.issues ?? []),
      ...(SHARED_UNIT_SCHEMAS.spelling.safeParse({ brand_words: [3] }).error?.issues ?? []),
    ];
    const messages = JSON.stringify(raised);
    for (const r of FIELD_RULES) expect(messages, r.id).toContain(JSON.stringify(r.message).slice(1, -1));
  });
});
