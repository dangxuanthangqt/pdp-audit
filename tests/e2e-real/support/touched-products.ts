// Products a real-data spec changed (a review, a Done) in this run's database copy. The copy is thrown away at the end, so
// nothing is put back; a later spec reads this list to pick a product no earlier spec touched (specs run in file order).

import fs from 'node:fs';
import path from 'node:path';
import type { RunInfo } from '../../e2e/support/run-info';

const file = (run: RunInfo): string => path.join(run.runDir, 'touched-products.json');

export const touchedProducts = (run: RunInfo): string[] =>
  fs.existsSync(file(run)) ? (JSON.parse(fs.readFileSync(file(run), 'utf8')) as string[]) : [];

export function markTouched(run: RunInfo, handle: string): void {
  const all = new Set(touchedProducts(run));
  all.add(handle);
  fs.writeFileSync(file(run), JSON.stringify([...all], null, 2));
}
