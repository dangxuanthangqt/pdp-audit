// How a candidate set of rules would change the results of the products already checked. The checkers are the real
// ones (lib/checks, called, never changed): for the SAME products and the SAME catalog data (read once) they run under
// the current rules and under the candidate rules, and the two answers are compared. Comparing with the stored
// `check_results` instead would mix in whatever changed on the site or in Odoo since the last scan.
// Reads the database, writes nothing. `onProgress` is called before the first chunk and after every chunk (done, total);
// it may throw to stop the run (the job uses it to notice a discarded draft or a stopped worker). The run gives the
// event loop a turn after each step (each checker build, each chunk), so the worker's heartbeat, lock refresh and
// shutdown signal keep running while it works (the CLI simply awaits it).

import { buildCheckers, type CatalogInput, type CheckRules } from '@/lib/checks/context';
import { runChecks } from '@/lib/checks/runner';
import { makeSpellChecker } from '@/lib/checks/spelling/py-spellchecker';
import type { DbHandle } from '@/lib/db/client';
import { productKey, type ProductRecord } from '@/lib/domain/product';
import { readCatalogInput } from '@/lib/scan/catalog-input';
import { activeDoneKeys } from '@/lib/signoff/done';
import { collectionsByHandle, impactProducts } from './impact-products';
import { IMPACT_AREAS, ImpactAccumulator, type ImpactSubject, type ImpactSummary } from './impact-summary';

/** Products checked per step: small enough for a smooth progress bar, large enough to cost nothing. */
export const IMPACT_CHUNK = 50;

/** One turn of the event loop (timers and I/O due run before this resolves). */
export const yieldToEventLoop = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export interface ImpactOptions {
  readonly onProgress?: (done: number, total: number) => void;
}

export interface ImpactData {
  readonly input: CatalogInput;
  readonly products: readonly ProductRecord[];
  readonly doneKeys: ReadonlySet<string>;
  readonly collections: ReadonlyMap<string, string>;
}

/** The comparison itself, on data already read (the database wrapper below, and the measurement of the golden set). */
export async function computeImpact(data: ImpactData, candidate: CheckRules, current: CheckRules, opts: ImpactOptions = {}): Promise<ImpactSummary> {
  const started = performance.now();
  const spell = makeSpellChecker();
  const now = buildCheckers(data.input, current, spell);
  await yieldToEventLoop();
  const next = buildCheckers(data.input, candidate, spell);
  await yieldToEventLoop();
  const total = data.products.length;
  const acc = new ImpactAccumulator(total);
  opts.onProgress?.(0, total);
  for (let from = 0; from < total; from += IMPACT_CHUNK) {
    const chunk = data.products.slice(from, from + IMPACT_CHUNK);
    const before = runChecks(now, chunk);
    const after = runChecks(next, chunk);
    for (const area of IMPACT_AREAS) {
      before[area].forEach(([p, results], i) => {
        const collection = data.collections.get(p.handle);
        const subject: ImpactSubject = { handle: p.handle, sku: p.sku, title: p.title, ...(collection !== undefined && { collection }), done: data.doneKeys.has(productKey(p)) };
        acc.add(subject, area, results, after[area][i]![1]);
      });
    }
    opts.onProgress?.(Math.min(from + IMPACT_CHUNK, total), total);
    await yieldToEventLoop();
  }
  return acc.finish(Math.round(performance.now() - started));
}

/** `computeImpact` on the products of the database (see the header). `ms` covers the reading as well. */
export async function computeRuleImpact(h: DbHandle, candidate: CheckRules, current: CheckRules, opts: ImpactOptions = {}): Promise<ImpactSummary> {
  const started = performance.now();
  const data: ImpactData = {
    input: readCatalogInput(h),
    products: impactProducts(h),
    doneKeys: activeDoneKeys(h.db),
    collections: collectionsByHandle(h),
  };
  const summary = await computeImpact(data, candidate, current, opts);
  return { ...summary, ms: Math.round(performance.now() - started) };
}
