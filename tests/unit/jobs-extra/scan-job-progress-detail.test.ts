// The scan job writes one JSON detail per PDP through ctx.progress (counters from the same call) and still stops as fast as
// before when the worker's signal fires.
import { describe, expect, it } from 'vitest';
import type { JobRow } from '@/lib/db/schema/jobs';
import { parseProgressDetail } from '@/lib/jobs/scan-progress-detail';
import { JobStopped } from '@/lib/jobs/progress';
import { makeScanJob } from '@/worker/jobs/scan';
import type { JobContext } from '@/worker/handler-registry';
import { testJobDeps } from '../scan-extra/migrated-db-fixture';
import { db, storefront } from '../scan/on-item-fixtures';
import { exec } from '../../helpers/memory-db';

const PAYLOAD = { handle: 'c', offline: false, gridId: null, fetchPdp: true, only: null };
type Write = { current: number; total: number | null | undefined; message: string | null | undefined };

/** `abortAtPdp`: the worker's signal fires while that PDP is being fetched. */
async function runScan(abortAtPdp?: string) {
  const h = await db();
  exec(h, "INSERT INTO collections(handle, title) VALUES('c', 'C')");
  const controller = new AbortController();
  const writes: Write[] = [];
  const fetched: string[] = [];
  const ctx: JobContext = {
    job: { id: 1, type: 'scan', payload: PAYLOAD } as unknown as JobRow,
    handle: h,
    signal: controller.signal,
    progress: (current, total, message) => {
      writes.push({ current, total, message });
    },
  };
  const outcome = await makeScanJob(testJobDeps(() => storefront(null, (pdp) => { fetched.push(pdp); if (pdp === abortAtPdp) controller.abort(); })))(ctx).then(
    (result) => ({ result }),
    (error: unknown) => ({ error }),
  );
  return { writes, outcome, fetched };
}

describe('scan job progress detail', () => {
  it('writes the JSON detail with the counters of the same call, and the final counters equal the summary', async () => {
    const { writes, outcome } = await runScan();
    const items = writes.map((w) => ({ w, detail: parseProgressDetail(w.message) })).filter((x) => x.detail !== null);
    expect(items.map((x) => [x.w.current, x.w.total, x.detail!.done])).toEqual([[1, 4, 1], [2, 4, 2], [3, 4, 3], [4, 4, 4]]);
    expect(items.map((x) => x.detail!.handle)).toEqual(['b-card', 'woodland-pack', 'sub', 'ghost']);
    const last = items[3]!.detail!;
    const { summary } = (outcome as { result: { summary: { htmlErrors: string[]; flashSale: string[]; notInOdoo: string[] } } }).result;
    expect([last.errors, last.flash_sale, last.not_in_odoo]).toEqual([summary.htmlErrors.length, summary.flashSale.length, summary.notInOdoo.length]);
  });

  it('keeps every other message a plain string (and no per-item text line)', async () => {
    const { writes } = await runScan();
    const plain = writes.filter((w) => parseProgressDetail(w.message) === null).map((w) => w.message);
    expect(plain.length).toBeGreaterThan(0);
    expect(plain.some((m) => m?.startsWith('Scanning collection'))).toBe(true);
    expect(plain.some((m) => m?.startsWith('  ['))).toBe(false);
  });

  it('keeps the PDP count on the text messages written after the first PDP (the bar does not fall back to 0)', async () => {
    const { writes } = await runScan();
    const firstItem = writes.findIndex((w) => parseProgressDetail(w.message) !== null);
    const after = writes.slice(firstItem).filter((w) => parseProgressDetail(w.message) === null);
    expect(after.map((w) => w.message)).toEqual(['Running checks …']);
    expect(after.map((w) => [w.current, w.total])).toEqual([[4, 4]]);
  });

  it('stops with JobStopped when the signal fires during a PDP: that product is not reported and no later PDP is fetched', async () => {
    const { writes, outcome, fetched } = await runScan('woodland-pack');
    expect((outcome as { error: unknown }).error).toBeInstanceOf(JobStopped);
    expect(writes.map((w) => parseProgressDetail(w.message)?.handle).filter(Boolean)).toEqual(['b-card']);
    expect(fetched).toEqual(['b-card', 'woodland-pack']);
  });
});
