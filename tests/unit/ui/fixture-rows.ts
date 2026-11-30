import { readFileSync } from 'node:fs';
import path from 'node:path';

/** One row of tests/fixtures/golden/check-results-sample.jsonl (real data exported from the Python tool). */
export interface CheckRow {
  sku: string;
  handle: string;
  check_item: string;
  status: string;
  reason: string;
}

const FILE = path.resolve(import.meta.dirname, '../../fixtures/golden/check-results-sample.jsonl');

export function loadCheckRows(): CheckRow[] {
  return readFileSync(FILE, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const r = JSON.parse(line) as CheckRow;
      return { sku: r.sku, handle: r.handle, check_item: r.check_item, status: r.status, reason: r.reason };
    });
}

/**
 * TEST DATA ONLY: cycles the golden rows to reach `count` rows for the virtualization test.
 * `id` is made unique per repeat; no value is invented.
 */
export function repeatRows(count: number): Array<CheckRow & { id: string }> {
  const base = loadCheckRows();
  return Array.from({ length: count }, (_, i) => ({ ...base[i % base.length]!, id: String(i) }));
}
