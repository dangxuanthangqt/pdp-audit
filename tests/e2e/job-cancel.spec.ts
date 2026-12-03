// Cancel a waiting job (plan 261203-0211): a fake `running` catalog row keeps the worker from claiming anything, a real
// scan is queued behind it, and the user cancels it from the global strip. The job ends as failed + error 'cancelled',
// the strip drops it, and the Sources history shows "Đã huỷ". Cancelling a RUNNING job is covered by the worker and button
// unit tests (a real scan needs far longer than an E2E should).

import { expect, test } from './support/e2e-test';
import { execute, queryOne } from './support/test-database';

const HANDLE = 'star-war-christmas-cards';

test('a waiting job is cancelled from the job strip and shows as "Đã huỷ" in the history', async ({ page, request }) => {
  const fake = Number(
    queryOne<{ id: number }>(
      `INSERT INTO jobs (type, status, payload, created_at, started_at, heartbeat_at, created_by)
       VALUES ('catalog', 'running', '{"collectionsOnly":false}', strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime'),
               strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime'), strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime'), 'e2e-fake')
       RETURNING id`,
    )?.id,
  );
  try {
    expect(fake).toBeGreaterThan(0);
    const created = await request.post('/api/jobs', { data: { type: 'scan', payload: { handle: HANDLE } } });
    expect(created.status(), 'POST /api/jobs').toBe(202);
    const { job } = (await created.json()) as { job: { id: number; status: string } };
    expect(job.status).toBe('queued');

    await page.goto('/');
    const strip = page.getByRole('region', { name: 'Lần chạy đang chạy và đang chờ' });
    // Each strip row ends with a cancel button, so the row text is checked on the row, not on a whole-text match.
    const row = strip.getByRole('listitem').filter({ has: page.getByRole('button', { name: `Huỷ lần chạy #${job.id}` }) });
    await expect(row).toContainText('Đang chờ');
    await row.getByRole('button', { name: `Huỷ lần chạy #${job.id}` }).click(); // a waiting job: no confirmation
    await expect(page.getByRole('button', { name: `Huỷ lần chạy #${job.id}` })).toHaveCount(0);

    const stored = await (await request.get(`/api/jobs/${job.id}`)).json() as { status: string; error: string | null };
    expect(stored).toMatchObject({ status: 'failed', error: 'cancelled' });

    await page.goto('/sources');
    const history = page.getByRole('row').filter({ has: page.getByRole('cell', { name: String(job.id), exact: true }) });
    await expect(history).toContainText('Đã huỷ');
    await expect(history).not.toContainText('Thất bại');
  } finally {
    execute(`DELETE FROM jobs WHERE id = ?`, fake); // never leave a running row: it would block the queue for later specs
  }
});
