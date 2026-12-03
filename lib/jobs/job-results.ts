// What a finished job stores in `jobs.result` (JSON) and the one-line message the UI and the CLI show, worded like the
// Python web jobs (`web/app.py` api_rescan, api_catalog_refresh, api_season_refresh, api_holidays_refresh).

import { statusCounts } from '@/lib/checks/runner';
import type { CheckRun } from '@/lib/scan/check-collection';
import type { ScanSummary } from '@/lib/scan/scan-summary';
import type { SeasonRun } from '@/lib/season/refresh-season';

export interface CheckRunSummary {
  products: number;
  checked: number;
  done_skipped: number;
  reopened: [key: string, changes: string[]][];
  /** Handles whose results were (re)written by this run, in page order. */
  checked_handles: string[];
  /** check item → status → count, for the products checked. */
  counts: Record<string, Record<string, number>>;
}

export function checkRunSummary(run: CheckRun): CheckRunSummary {
  const all = [...run.price, ...run.name, ...run.desc];
  const counts: Record<string, Record<string, number>> = {};
  for (const [item, counter] of statusCounts(all)) counts[item] = Object.fromEntries(counter.entries());
  const handles = new Set<string>();
  for (const [p] of all) handles.add(p.handle);
  return {
    products: run.products, checked: run.checked, done_skipped: run.doneSkipped, reopened: run.reopened,
    checked_handles: [...handles], counts,
  };
}

/** ", K done (not re-checked)" only when some products were skipped: "0 done" next to a "Done" badge only confuses. */
const skippedNote = (doneSkipped: number) => (doneSkipped > 0 ? `, ${doneSkipped} done (not re-checked)` : '');

/** api_rescan: "N products scanned, M checked[, K done (not re-checked)][, R re-opened because they changed]". */
export function rescanMessage(s: ScanSummary, run: CheckRun): string {
  let msg = `${s.products} products scanned, ${run.checked} checked${skippedNote(run.doneSkipped)}`;
  if (run.reopened.length) msg += `, ${run.reopened.length} re-opened because they changed`;
  return msg;
}

export function checkMessage(run: CheckRun): string {
  let msg = `${run.checked} products checked${skippedNote(run.doneSkipped)}`;
  if (run.reopened.length) msg += `, ${run.reopened.length} re-opened because they changed`;
  return msg;
}

/** api_season_refresh. */
export function seasonMessage(run: SeasonRun): string {
  let msg = `${run.refreshed.length} of ${run.collections} collection lists re-read, ` +
    `${run.partB} products not in any ${run.occasion} collection checked ` +
    `(${run.pdpFetched} PDP pages opened for the Flash Sale badge)`;
  if (run.check?.doneSkipped) msg += ` (${run.check.doneSkipped} done, not re-checked)`;
  if (run.gone.length) msg += `; ${run.gone.length} no longer on the site (refresh the catalog index): ${run.gone.slice(0, 3).join(', ')}`;
  if (run.errors.length) msg += `; ${run.errors.length} could not be read: ${run.errors.slice(0, 3).join('; ')}`;
  return msg;
}

/** api_holidays_refresh. */
export function holidaysMessage(res: { holidays: number; errors: string[] }): string {
  return `${res.holidays} holiday dates${res.errors.length ? `; failed: ${res.errors.join('; ')}` : ''}`;
}
