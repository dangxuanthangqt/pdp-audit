// Jobs `scan` (Python web api_rescan / cli cmd_scan) and `check` (cli cmd_check). Both refuse to run while a rule file
// is invalid (decision W4) and load a newer Odoo export first. A scan reads the collection online (live grid + Shopify
// list + PDP pages) or offline (Constructor grid + the local catalog: no lovepop.com request at all), then checks it.
// RateLimited fails the job with the Python message; everything read before it stays saved.

import { count, eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts, collections } from '@/lib/db/schema/catalog';
import type { NotifyFn } from '@/lib/domain/injectables';
import { assertRulesValid, defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { checkMessage, checkRunSummary, rescanMessage } from '@/lib/jobs/job-results';
import { workerPayload } from '@/lib/jobs/job-types';
import { JobStopped, jobNotifier } from '@/lib/jobs/progress';
import { refreshCollections } from '@/lib/scan/catalog';
import { checkCollection } from '@/lib/scan/check-collection';
import { membersOffline } from '@/lib/scan/members-offline';
import { ensureOdooLoaded, isOdooProblem } from '@/lib/scan/odoo-sources';
import { scanCollection, type ScanOptions } from '@/lib/scan/scan-collection';
import type { Handler, JobContext } from '../handler-registry';

/** Python `_ensure_odoo`: a newer export is loaded; a missing or bad one stops the job ("ODOO PROBLEM: …"). */
async function ensureOdoo(h: DbHandle, notify: NotifyFn, deps: JobDeps): Promise<void> {
  try {
    await ensureOdooLoaded(h, { progress: notify, dropDir: deps.odooDropDir });
  } catch (e) {
    if (isOdooProblem(e)) throw new Error(`ODOO PROBLEM: ${e.message}`, { cause: e });
    throw e;
  }
}

/**
 * Progress of a scan: `notify` for the plain-text messages (jobNotifier), `onItem` for one JSON detail (v 1) per scanned PDP with
 * the count and total from the same call, so the bar moves with it. Both throw JobStopped once the job's signal fired, so a stop
 * is noticed at the end of the PDP in flight. The "[i/n]" lines that used to carry the count are gone, so a text message written
 * after the first PDP (a 429 notice, "Running checks …") repeats the PDP count instead of resetting the bar to 0.
 */
function scanProgress(ctx: JobContext): { notify: NotifyFn; onItem: NonNullable<ScanOptions['onItem']> } {
  let counted: { current: number; total: number } | null = null;
  const notify = jobNotifier({
    signal: ctx.signal,
    progress: (current, total, message) => (counted ? ctx.progress(counted.current, counted.total, message) : ctx.progress(current, total, message)),
  });
  const onItem: NonNullable<ScanOptions['onItem']> = (detail, total) => {
    if (ctx.signal.aborted) throw new JobStopped();
    counted = { current: detail.done, total };
    ctx.progress(detail.done, total, JSON.stringify(detail));
  };
  return { notify, onItem };
}

export const makeScanJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const p = workerPayload('scan', ctx.job.payload);
  assertRulesValid(deps);
  const h = ctx.handle;
  const { notify, onItem } = scanProgress(ctx);
  await ensureOdoo(h, notify, deps);
  const sf = deps.storefront();
  sf.client.notify = notify;
  if (!p.offline && (h.db.select({ n: count() }).from(collections).get()?.n ?? 0) === 0) {
    notify('Loading the collection list …');
    await refreshCollections(h, sf);
  }
  notify(`Scanning collection '${p.handle}'${p.offline ? ' (offline: no lovepop.com requests)' : ''} ...`);
  const summary = p.offline
    ? await membersOffline(h, sf, p.handle, p.gridId, notify)
    : await scanCollection(h, sf, p.handle, { fetchPdp: p.fetchPdp, progress: notify, onItem });
  notify('Running checks …');
  const run = await checkCollection(h, p.handle, p.only ?? undefined);
  return {
    message: rescanMessage(summary, run), summary, check: checkRunSummary(run), offline: p.offline,
    fetch_pdp: p.offline ? false : p.fetchPdp, storefront_requests: sf.client.requestCount,
  };
};

export const makeCheckJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const p = workerPayload('check', ctx.job.payload);
  assertRulesValid(deps);
  const h = ctx.handle;
  const scanned = h.db.select({ c: collectionProducts.collection }).from(collectionProducts)
    .where(eq(collectionProducts.collection, p.handle)).limit(1).get();
  if (!scanned) throw new Error(`Collection '${p.handle}' has not been scanned yet. Run: scan -c ${p.handle}`);
  const notify = jobNotifier(ctx);
  await ensureOdoo(h, notify, deps);
  notify('Running checks …');
  const run = await checkCollection(h, p.handle, p.only ?? undefined);
  return { message: checkMessage(run), check: checkRunSummary(run) };
};
