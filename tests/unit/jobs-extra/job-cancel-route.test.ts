// POST /api/jobs/:id/cancel: 200 with the `Job` contract, 404, 409 (finished / not cancellable while running), 400 for a
// bad id, 403 for a foreign or cross-site request (before the database is touched), a second call is a 409.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/jobs/[id]/cancel/route';
import { getDbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { Job } from '@/lib/views/types';
import { tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
const BASE = 'http://127.0.0.1:3000';
const own = { host: '127.0.0.1:3000', origin: BASE, 'sec-fetch-site': 'same-origin' };

beforeEach(() => {
  tmp.useAppDb();
});

const call = (id: string, headers: Record<string, string> = own) =>
  POST(new Request(`${BASE}/api/jobs/${id}/cancel`, { method: 'POST', headers }), { params: Promise.resolve({ id }) });
const errorOf = async (res: Response) => ((await res.json()) as { error: string }).error;
const addJob = (type: string, status: string): number => {
  const id = enqueueJob(getDbHandle().db, { type, payload: type === 'scan' ? { handle: 'x' } : {} });
  if (status !== 'queued') getDbHandle().sqlite.prepare('update jobs set status=?, started_at=?, finished_at=? where id=?')
    .run(status, '2026-12-03T00:01:00Z', status === 'running' ? null : '2026-12-03T00:02:00Z', id);
  return id;
};

describe('POST /api/jobs/:id/cancel', () => {
  it('cancels a waiting job: 200, the Job contract, failed + cancelled', async () => {
    const id = addJob('scan', 'queued');
    const res = await call(String(id));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const job = Job.parse(await res.json());
    expect(job).toMatchObject({ id, status: 'failed', error: 'cancelled' });
    expect(job.finished_at).not.toBeNull();
    expect(getJob(getDbHandle().db, id)).toMatchObject({ status: 'failed', error: 'cancelled' });
  });

  it('cancels a running scan', async () => {
    const id = addJob('scan', 'running');
    const res = await call(String(id));
    expect([res.status, Job.parse(await res.json()).error]).toEqual([200, 'cancelled']);
  });

  it('404 for an unknown job', async () => {
    const res = await call('999');
    expect([res.status, await errorOf(res)]).toEqual([404, 'Unknown job 999.']);
  });

  it('409 for a finished job, and for the second call on the same job', async () => {
    const done = addJob('scan', 'done');
    const res = await call(String(done));
    expect([res.status, await errorOf(res)]).toEqual([409, 'The job has already finished.']);
    expect(getJob(getDbHandle().db, done)).toMatchObject({ status: 'done', error: null });

    const id = addJob('scan', 'queued');
    expect((await call(String(id))).status).toBe(200);
    expect((await call(String(id))).status).toBe(409);
  });

  it.each(['odoo-load', 'image-import', 'check-access', 'holidays', 'rules-impact'])('409 for a running %s, row unchanged', async (type) => {
    const id = addJob(type, 'running');
    const res = await call(String(id));
    expect([res.status, await errorOf(res)]).toEqual([409, 'This type of job cannot be cancelled while it is running.']);
    expect(getJob(getDbHandle().db, id)).toMatchObject({ status: 'running', error: null });
  });

  it('a waiting odoo-load can be cancelled (only the running one cannot)', async () => {
    expect((await call(String(addJob('odoo-load', 'queued')))).status).toBe(200);
  });

  it('503 with a fixed message (nothing leaked) when the database fails', async () => {
    const id = addJob('scan', 'queued');
    getDbHandle().sqlite.exec('drop table jobs');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call(String(id));
    expect([res.status, await errorOf(res)]).toEqual([503, 'Could not cancel the job (database unavailable).']);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it.each(['0', '-1', 'abc', '1.5', '01', '99999999999999999', '9007199254740993'])('400 for the id %s', async (raw) => {
    const res = await call(raw);
    expect([res.status, await errorOf(res)]).toEqual([400, 'The job id must be a positive integer.']);
  });

  it.each([
    ['a foreign Host', { host: 'evil.example' }],
    ['a cross-site Origin', { host: '127.0.0.1:3000', origin: 'https://evil.example' }],
    ['Sec-Fetch-Site: cross-site', { host: '127.0.0.1:3000', 'sec-fetch-site': 'cross-site' }],
    ['an opaque Origin: null', { host: '127.0.0.1:3000', origin: 'null' }],
  ])('refuses %s with 403 and cancels nothing', async (_label, headers) => {
    const id = addJob('scan', 'queued');
    const res = await call(String(id), headers);
    expect([res.status, await errorOf(res)]).toEqual([403, expect.stringMatching(/localhost|Cross-site/)]);
    expect(getJob(getDbHandle().db, id)).toMatchObject({ status: 'queued', error: null });
  });
});
