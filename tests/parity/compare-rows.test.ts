// The parity comparator itself: a changed field, a missing or an extra row is reported; allowed-diffs.yaml is
// validated and only exact (handle, check_item, field) entries are accepted.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { checkResult, FAIL, PASS } from '@/lib/checks/model';
import { compareRows, readAllowedDiffs, rowKey, splitAllowed, toParityRow, type ParityRow } from './compare-rows';
import { renderReport } from './report';

const golden = (rows: ParityRow[]) => new Map(rows.map((r) => [rowKey(r.handle, r.check_item), r]));
const base = toParityRow('a', checkResult('price', PASS, '', { basis: ['x'], detail: { b: 1, a: [1, 'é'] } }));

it('serializes basis/detail like the golden exporter (sort_keys, ensure_ascii=False)', () => {
  expect([base.basis, base.detail]).toEqual(['["x"]', '{"a": [1, "é"], "b": 1}']);
});

it('reports field diffs, missing and extra rows', () => {
  const changed = { ...base, reason: 'other', detail: '{}' };
  const extra = toParityRow('b', checkResult('price', FAIL));
  const missing = toParityRow('c', checkResult('price', PASS));
  const out = compareRows(golden([base, missing]), [changed, extra]);
  expect(out.compared).toBe(1);
  expect(out.diffs.map((d) => d.field)).toEqual(['reason', 'detail']);
  expect([out.missing, out.extra]).toEqual([[rowKey('c', 'price')], [rowKey('b', 'price')]]);
  const report = renderReport({ label: 't', products: 2, outcome: out, unexplained: out.diffs, allowed: [] });
  expect(report).toContain('### price × reason (1)');
});

it('accepts only listed diffs and validates the allow-list file', () => {
  const diffs = compareRows(golden([base]), [{ ...base, reason: 'x', status: FAIL }]).diffs;
  const split = splitAllowed(diffs, [{ handle: 'a', check_item: 'price', field: 'reason', reason: 'Python set order (seed runs)', approved_by: 'Vi' }]);
  expect([split.allowed.map((d) => d.field), split.unexplained.map((d) => d.field)]).toEqual([['reason'], ['status']]);
  expect(readAllowedDiffs()).toEqual([]);
  const bad = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'allowed-')), 'a.yaml');
  fs.writeFileSync(bad, 'allowed:\n  - { handle: a, check_item: price, field: colour, reason: no, approved_by: x }\n');
  expect(() => readAllowedDiffs(bad)).toThrow();
});
