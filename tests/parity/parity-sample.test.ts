// CI parity gate: the committed stratified sample (111 products × 17 checks, every (check_item, status) pair of the
// full set covered) must equal the Python golden rows on all six fields.
import { expect, it } from 'vitest';
import { writeReport } from './report';
import { sampleParity } from './run-parity';

it('committed sample: every (handle, check_item) row equals the Python golden row on all six fields', () => {
  const s = sampleParity();
  const report = writeReport('diff-report-sample', s);
  expect(s.outcome.missing, report).toEqual([]);
  expect(s.outcome.extra, report).toEqual([]);
  expect(s.unexplained, report).toEqual([]);
  expect(s.products).toBe(111);
  expect(s.outcome.compared).toBe(111 * 17);
});
