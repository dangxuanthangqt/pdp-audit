// Run the 17 checks on a collection or a list of products and store the results (Python `pipeline.check_collection`,
// `pipeline.check_products`, runner.py `run_*_checks`): re-open Done products whose content changed, then check
// every product that is not Done, one transaction per area. Image staleness needs nothing here: like Python it is
// computed when read (lib/signoff/image-staleness.ts compares the stored fingerprint with the current content).

import { buildCheckers, type Checkers } from '@/lib/checks/context';
import { ITEMS_BY_AREA, runChecks, type CheckOnly } from '@/lib/checks/runner';
import { saveAreaResults } from '@/lib/checks/save-results';
import type { CheckResult } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { productKey, type ProductRecord } from '@/lib/domain/product';
import { isDone } from '@/lib/signoff/done';
import { reopenChanged } from '@/lib/signoff/reopen';
import { readCatalogInput } from './catalog-input';
import { collectionRows } from './product-store';

export type { CheckOnly };

/** pipeline.CheckRun. `price`/`name`/`desc` stay mutable (the season refresh test replaces `run.price`). */
export interface CheckRun {
  products: number;
  checked: number;
  doneSkipped: number;
  reopened: [key: string, changes: string[]][];
  price: [ProductRecord, CheckResult[]][];
  name: [ProductRecord, CheckResult[]][];
  desc: [ProductRecord, CheckResult[]][];
}

export interface CheckOptions {
  /** Prebuilt checkers (tests, parity); default: built from this database like Python's build_*_checker. */
  checkers?: Checkers;
}

export async function checkProducts(h: DbHandle, rows: ProductRecord[], only?: CheckOnly, opts: CheckOptions = {}): Promise<CheckRun> {
  const reopened = reopenChanged(h, rows);
  const active = rows.filter((r) => !isDone(h, productKey(r)));
  const run: CheckRun = {
    products: rows.length, checked: active.length, doneSkipped: rows.length - active.length, reopened, price: [], name: [], desc: [],
  };
  if (!active.length) return run;
  const results = runChecks(opts.checkers ?? buildCheckers(readCatalogInput(h)), active, only);
  for (const area of ['price', 'name', 'desc'] as const) {
    if (only !== undefined && only !== area) continue;
    saveAreaResults(h, ITEMS_BY_AREA[area], results[area]);
    run[area] = results[area];
  }
  return run;
}

/** `check_collection`: every product of a scanned collection, in page order. */
export function checkCollection(h: DbHandle, handle: string, only?: CheckOnly, opts: CheckOptions = {}): Promise<CheckRun> {
  return checkProducts(h, collectionRows(h, handle), only, opts);
}
