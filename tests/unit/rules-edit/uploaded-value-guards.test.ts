// The guard that runs before anything else reads uploaded rules (review of phase 01, W1): `__proto__` keys and nesting
// deeper than any rule ever needs. The walk is iterative, so 100,000 levels give an issue, never a RangeError.
import { describe, expect, it } from 'vitest';
import { forbiddenKeysInFile, forbiddenKeysInUnit, MAX_RULE_DEPTH } from '@/lib/rules/edit/uploaded-value-guards';

/** A list nested `depth` times, built without recursion. */
function nested(depth: number): unknown {
  let v: unknown = 'x';
  for (let i = 0; i < depth; i++) v = [v];
  return v;
}

describe('prototype key and depth guard', () => {
  it('100,000 levels in a unit value: one "too deep" issue at the level where the cap is reached', () => {
    const issues = forbiddenKeysInUnit('product-types/x', { notes: nested(100_000) });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: 'UNIT_SCHEMA_INVALID', unit: 'product-types/x' });
    expect(issues[0]!.path.startsWith('notes[0][0]')).toBe(true);
    expect(issues[0]!.message).toMatch(/nested too deeply/);
  });

  it('100,000 levels in a file: inside a unit value it names the unit, elsewhere the file (both RULE_FILE_INVALID)', () => {
    const inUnit = forbiddenKeysInFile({ units: [{ unit: 'shared/thresholds', value: { x: nested(100_000) } }] });
    expect(inUnit.map((i) => [i.code, i.unit])).toEqual([['RULE_FILE_INVALID', 'shared/thresholds']]);
    const top = forbiddenKeysInFile({ deep: nested(100_000), units: [] });
    expect(top.map((i) => [i.code, i.unit])).toEqual([['RULE_FILE_INVALID', 'rules']]);
  });

  it('the real depth of a rule file stays far under the cap; the cap itself is exact', () => {
    expect(MAX_RULE_DEPTH).toBe(64);
    expect(forbiddenKeysInUnit('u', nested(MAX_RULE_DEPTH))).toEqual([]);
    expect(forbiddenKeysInUnit('u', nested(MAX_RULE_DEPTH + 1))).toHaveLength(1);
  });

  it('__proto__ keys in document order, with their paths', () => {
    const value = JSON.parse('{"a": {"__proto__": 1}, "b": [{"c": {"__proto__": 2}}]}') as unknown;
    expect(forbiddenKeysInUnit('shared/naming', value).map((i) => i.path)).toEqual(['a.__proto__', 'b[0].c.__proto__']);
  });
});
