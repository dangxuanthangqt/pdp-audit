// rules/rules-seed.json, the seed of an empty database since the cutover (exported from the database with
// `npm run rules:export -- --out rules/rules-seed.json --exported-at 2026-12-02T00:00:00` at the cutover): a full rules
// file that reads without any issue into the whole model (72 product types, the 8 shared units), every unit at the
// current schema version, and canonical (written back from its own model it is the same bytes).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readRulesSeed, RULES_SEED_FILE } from '@/lib/rules/import/rules-seed';
import { readRuleFile } from '@/lib/rules/rule-file/read-rule-file';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { CURRENT_SCHEMA_VERSION } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';

const text = fs.readFileSync(RULES_SEED_FILE, 'utf8');

describe('rules/rules-seed.json', () => {
  it('reads as a full rules file: 72 product types and the 8 shared units, no issue', () => {
    const read = readRuleFile(text);
    expect([read.scope, read.issues, read.rulesVersion]).toEqual(['full', [], 1]);
    expect([read.data!.productTypes.length, Object.keys(read.data!.shared).sort()]).toEqual([72, [...SHARED_UNIT_NAMES].sort()]);
  });

  it('every unit is at the current schema version of its kind', () => {
    const units = (JSON.parse(text) as { units: { kind: keyof typeof CURRENT_SCHEMA_VERSION; schema_version: number }[] }).units;
    expect(units.filter((u) => u.schema_version !== CURRENT_SCHEMA_VERSION[u.kind])).toEqual([]);
  });

  it('is canonical: its model written with its own header gives the same bytes', () => {
    const seed = readRulesSeed();
    if ('issues' in seed) throw new Error('the seed does not read');
    expect(writeRuleFile(seed.data, { scope: 'full', rulesVersion: 1, exportedAt: '2026-12-02T00:00:00' })).toBe(text);
  });
});
