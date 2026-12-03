// Run the "Kiểm tra collection" job of one collection page against the real site and wait for it to end. A job that ended
// with the app's 429 message trips the circuit breaker (no @network spec talks to lovepop.com after it) and skips the test,
// or fails it with E2E_REAL_STRICT=1. Any other failure fails the test with the job's own error text.

import type { APIRequestContext, Page } from '@playwright/test';
import type { Job } from '@/lib/views/types';
import type { RunInfo } from '../../e2e/support/run-info';
import { startJob } from '../../e2e/support/job-panel';
import { isRateLimitError, isStrict, markBlocked } from './rate-limit-breaker';
import { expect, test } from './real-e2e-test';
import { MAX_SCAN_PDPS } from './real-target-collections';
import { lastScannedAt } from './scan-result-invariants';

/**
 * A scan is allowed to take as long as it keeps moving. The product count stored in the database is only a hint (the site
 * grows), so the wait is bound by progress, not by that count: no change of status or of the n/total counter for STALL_MS
 * fails it (the worker polls every 2 s and the first requests are slow), and SCAN_CAP_MS stops anything that never ends.
 */
const STALL_MS = 90_000;
const SCAN_CAP_MS = 600_000;
/**
 * The scan reads the live grid, which can list far more products than the Shopify list the setup asked about (3 listed, 64 on
 * the grid). Past MAX_SCAN_PDPS pages the job is cancelled: a real run must stay light on lovepop.com (about two requests each).
 */
export const scanTimeoutMs = (): number => SCAN_CAP_MS + 60_000;

/** Ask the worker to stop the job and wait until it has: no later spec may start while a big scan still reads the site. */
async function cancelAndWait(request: APIRequestContext, id: number): Promise<void> {
  const res = await request.post(`/api/jobs/${id}/cancel`);
  if (!res.ok()) throw new Error(`the cancel of job #${id} was refused (HTTP ${res.status()}): stop the run and check the worker`);
  const until = Date.now() + 60_000; // the worker stops at the end of the page in flight
  while (Date.now() < until) {
    const job = (await (await request.get(`/api/jobs/${id}`)).json()) as Job;
    if (job.status === 'done' || job.status === 'failed') return;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error(`job #${id} did not stop within 60 s of its cancel: stop the run and check the worker`);
}

async function waitForJobToEnd(request: APIRequestContext, id: number, handle: string): Promise<Job> {
  const begun = Date.now();
  let seen = '';
  let movedAt = begun;
  for (;;) {
    const job = (await (await request.get(`/api/jobs/${id}`)).json()) as Job;
    if (job.status === 'done' || job.status === 'failed') return job;
    if (job.progress_total !== null && job.progress_total > MAX_SCAN_PDPS) {
      await cancelAndWait(request, id);
      throw new Error(
        `the scan of ${handle} reads ${job.progress_total} products (more than ${MAX_SCAN_PDPS}); cancelled to spare lovepop.com. ` +
        'Name smaller collections with E2E_REAL_COLLECTIONS=handle1,handle2.',
      );
    }
    const now = Date.now();
    const state = `${job.status} ${job.progress_current}/${job.progress_total}`;
    if (state !== seen) { seen = state; movedAt = now; }
    if (now - movedAt > STALL_MS) throw new Error(`the scan of ${handle} stood still for ${STALL_MS / 1000} s at "${state}"`);
    if (now - begun > SCAN_CAP_MS) throw new Error(`the scan of ${handle} did not end within ${SCAN_CAP_MS / 1000} s (at "${state}")`);
    await new Promise((r) => setTimeout(r, 2_000));
  }
}

/** Stop every later @network spec, then skip this test (E2E_REAL_STRICT=1: fail it). */
function tripBreaker(run: RunInfo, handle: string, reason: string, detail: string): void {
  markBlocked(run.runDir, reason, null);
  if (isStrict()) throw new Error(`lovepop.com blocked us while scanning ${handle}: ${detail}`);
  test.skip(true, `lovepop.com blocked us while scanning ${handle}: ${detail}`);
}

/**
 * Only HTTP 429 makes the app fail a job. A 403 or a challenge page on every product page leaves a job that ends "done" with
 * a product list full of read errors, so the summary is read: a read error naming HTTP 403 / 429, or errors on at least half of
 * the products, means the site is blocking us. Null when the scan read the site normally.
 */
export function blockedScanReason(job: Job): string | null {
  const summary = (job.result as { summary?: { htmlErrors?: unknown; products?: unknown } } | null)?.summary;
  const errors = Array.isArray(summary?.htmlErrors) ? summary.htmlErrors.filter((e): e is string => typeof e === 'string') : [];
  if (errors.length === 0) return null;
  const products = typeof summary?.products === 'number' ? summary.products : 0;
  if (errors.some((e) => /\b(?:403|429)\b/.test(e))) return `read product pages the site refused (${errors.length} read errors, e.g. "${errors[0]}")`;
  if (errors.length * 2 >= Math.max(products, 1)) return `could not read ${errors.length} of ${products} product pages (e.g. "${errors[0]}")`;
  return null;
}

export async function runScanJob(
  page: Page, request: APIRequestContext, run: RunInfo, handle: string,
): Promise<{ job: Job; panelText: string }> {
  await page.goto(`/collections/${handle}`);
  const label = lastScannedAt(handle) ? 'Kiểm tra lại collection' : 'Kiểm tra collection';
  const started = await startJob(page, label);
  const status = started.panel.getByRole('status');
  const job = await waitForJobToEnd(request, started.id, handle);
  await expect(status).toHaveText(/^(Hoàn tất|Thất bại)/, { timeout: 60_000 }); // the page polls every 2 s; a long collection page renders slowly
  if (job.status === 'failed') {
    if (isRateLimitError(job.error)) tripBreaker(run, handle, `a scan of ${handle} ended with the rate-limit message`, `${job.error}`);
    throw new Error(`the scan of ${handle} failed: ${job.error}`);
  }
  const blocked = blockedScanReason(job);
  if (blocked) tripBreaker(run, handle, `a scan of ${handle} ${blocked}`, `the scan ${blocked}`);
  return { job, panelText: (await status.textContent()) ?? '' };
}
