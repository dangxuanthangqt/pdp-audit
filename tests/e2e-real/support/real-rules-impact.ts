// The impact of a rules draft on the real data: the app tries the new rules on every product that has results (thousands in
// a real copy), so it takes longer than the offline suite's 60 s. Also queues the "check" job a person's rules change leads
// to (the results move only after it) and waits for it. Reads the stored products only: no request to lovepop.com.

import type { APIRequestContext, Page } from '@playwright/test';
import { IMPACT_DONE, NOT_MEASURED } from '../../e2e/support/rules-import-page';
import { expect } from './real-e2e-test';

export const IMPACT_TIMEOUT_MS = 300_000;
export const CHECK_TIMEOUT_MS = 300_000;

/** Wait for "N trên M sản phẩm đổi kết quả." (or the "none" sentence); returns N. */
export async function awaitRealImpact(page: Page): Promise<number> {
  const done = page.getByText(IMPACT_DONE).first();
  await expect(done.or(page.getByText(NOT_MEASURED))).toBeVisible({ timeout: IMPACT_TIMEOUT_MS });
  await expect(page.getByText(NOT_MEASURED), 'the impact of a fresh draft must be worked out, never "not measured"').toHaveCount(0);
  await expect(done).toBeVisible();
  const text = (await done.textContent()) ?? '';
  const changed = /^\s*([\d.,]+) trên /.exec(text);
  return changed ? Number(changed[1]!.replace(/[.,]/g, '')) : 0;
}

/** POST /api/jobs {type:'check'} the way the pages do (from the page, same origin), then wait until the job is done. */
export async function runCheckJob(page: Page, request: APIRequestContext, collection: string): Promise<void> {
  const queued = await page.evaluate(async (handle) => {
    const res = await fetch('/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'check', payload: { handle } }) });
    return { status: res.status, body: (await res.json()) as { job: { id: number } } };
  }, collection);
  expect([202, 409]).toContain(queued.status);
  await expect.poll(async () => {
    const job = (await (await request.get(`/api/jobs/${queued.body.job.id}`)).json()) as { status: string; error: string | null };
    return job.status === 'failed' ? `failed: ${job.error}` : job.status;
  }, { timeout: CHECK_TIMEOUT_MS, intervals: [1_000, 2_000, 5_000] }).toBe('done');
}
