// Requirement E2E 5 on star-war-christmas-cards: with the storefront answering 429, a rescan fails with the Python message.

import { RATE_LIMIT_MESSAGE } from '@/lib/fetch/http-errors';
import { expect, test } from './support/e2e-test';
import { expectJobEnds, startJob } from './support/job-panel';
import { setStubMode, stubRequests } from './support/stub-control';

const COLLECTION = 'star-war-christmas-cards';

test('a storefront answering 429 fails the rescan with the Python message', async ({ page, run, request }) => {
  test.setTimeout(120_000); // the client waits 15 s (the 429 minimum) before its one retry
  const before = (await stubRequests(run)).length;
  await setStubMode(run, { storefront429: true });
  try {
    await page.goto(`/collections/${COLLECTION}`);
    const job = await startJob(page, 'Kiểm tra lại collection');
    await expectJobEnds(job, 'Thất bại');
    await expect(job.panel).toContainText(RATE_LIMIT_MESSAGE);
    const stored = await (await request.get(`/api/jobs/${job.id}`)).json() as { status: string; error: string };
    expect(stored.status).toBe('failed');
    expect(stored.error).toBe(`${RATE_LIMIT_MESSAGE} (last page tried: /collections/${COLLECTION})`);
    const hits = (await stubRequests(run)).slice(before);
    expect(hits.map((r) => `${r.status} ${r.path}`)).toEqual([`429 /collections/${COLLECTION}`, `429 /collections/${COLLECTION}`]); // one try, one retry
  } finally {
    await setStubMode(run, { storefront429: false });
  }
});
