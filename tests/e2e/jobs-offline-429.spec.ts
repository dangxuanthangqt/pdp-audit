// Requirement E2E 5 on star-war-christmas-cards: an offline rescan runs to "Hoàn tất" reading only the Constructor
// stub (no storefront request); with the storefront answering 429, an online rescan fails with the Python message.

import { RATE_LIMIT_MESSAGE } from '@/lib/fetch/http-errors';
import { expect, test } from './support/e2e-test';
import { expectJobEnds, startJob } from './support/job-panel';
import { setStubMode, stubRequests } from './support/stub-control';

const COLLECTION = 'star-war-christmas-cards';

test('an offline rescan reaches done using only the Constructor grid', async ({ page, run, request }) => {
  const before = (await stubRequests(run)).length;
  await page.goto(`/collections/${COLLECTION}`);
  const job = await startJob(page, 'Kiểm tra offline (dùng dữ liệu đã đọc)');
  await expectJobEnds(job, 'Hoàn tất');

  const stored = await (await request.get(`/api/jobs/${job.id}`)).json() as { status: string; result: { message: string; offline: boolean; storefront_requests: number } };
  expect(stored).toMatchObject({ status: 'done', result: { offline: true, storefront_requests: 0 } });
  await expect(job.panel).toContainText(stored.result.message); // the result stays under the button
  const seen = (await stubRequests(run)).slice(before);
  expect(seen.map((r) => r.path)).toEqual([expect.stringMatching(/^\/browse\/collection_id\/star-wars-christmas-cards\?/)]);
});

test('a storefront answering 429 fails the online rescan with the Python message', async ({ page, run, request }) => {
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
