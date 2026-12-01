// POST /api/jobs (Zod validation, isValidHandle at the boundary, duplicate refusal, cross-site refusal), GET /api/jobs
// and GET /api/jobs/:id (exactly the Job contract, snake_case), and the rule guard of the queue (decision W4).
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as getJobRoute } from '@/app/api/jobs/[id]/route';
import { GET as listJobs, POST } from '@/app/api/jobs/route';
import { getDbHandle } from '@/lib/db/client';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { Job } from '@/lib/views/types';
import { brokenThresholdsSource } from '../../fixtures/rules-standard/broken-unit';
import { scalar, tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());

const BASE = 'http://127.0.0.1:3000';
const post = (body: unknown, headers: Record<string, string> = {}, base = BASE) =>
  POST(new Request(`${base}/api/jobs`, {
    method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers },
  }));
const getOne = (id: string) => getJobRoute(new Request(`${BASE}/api/jobs/${id}`), { params: Promise.resolve({ id }) });
const jobCount = () => scalar(getDbHandle(), 'SELECT COUNT(*) FROM jobs');

describe('POST /api/jobs', () => {
  it.each(['a/b', 'a%20b', 'a.b', '../x', 'a b', '', '-x'])('refuses the handle %j with 400 and queues nothing', async (handle) => {
    const res = await post({ type: 'scan', payload: { handle } });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toMatch(/handle/);
    expect(jobCount()).toBe(0);
  });

  it('queues a scan with a normalised payload (202), refuses the same job again (409 naming it)', async () => {
    const res = await post({ type: 'scan', payload: { handle: 'holiday-card-packs', offline: true } });
    expect(res.status).toBe(202);
    const { job } = (await res.json()) as { job: Job };
    expect(Job.strict().parse(job)).toMatchObject({ type: 'scan', status: 'queued', progress_current: 0 });
    expect(job.payload).toEqual({ handle: 'holiday-card-packs', offline: true, gridId: null, fetchPdp: true, only: null });
    const again = await post({ type: 'scan', payload: { offline: true, handle: 'holiday-card-packs', fetchPdp: true } });
    expect(again.status).toBe(409);
    expect(((await again.json()) as { job: Job }).job.id).toBe(job.id);
    expect((await post({ type: 'scan', payload: { handle: 'holiday-card-packs' } })).status).toBe(202); // online: other work
    expect(jobCount()).toBe(2);
  });

  it('refuses bad bodies: not JSON, unknown type, extra keys, an upload smuggled into odoo-load', async () => {
    expect((await post('{nope')).status).toBe(400);
    expect((await post({ type: 'rm-rf', payload: {} })).status).toBe(400);
    expect((await post({ type: 'season', payload: { occasion: 'Christmas', x: 1 } })).status).toBe(400);
    const smuggled = await post({ type: 'odoo-load', payload: { upload: { storedPath: '../../etc/passwd', originalName: 'x.xlsx', uploadedAt: 'now' } } });
    expect(smuggled.status).toBe(400);
    expect((await post({ type: 'odoo-load' })).status).toBe(202);
    expect((await post({ type: 'holidays' })).status).toBe(202);
  });

  it('refuses a cross-site request and a request to a non-loopback host (DNS rebinding)', async () => {
    expect((await post({ type: 'holidays' }, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post({ type: 'holidays' }, {}, 'http://evil.example:3000')).status).toBe(403);
    expect((await post({ type: 'holidays' }, { origin: BASE })).status).toBe(202);
  });
});

describe('GET /api/jobs/:id and GET /api/jobs', () => {
  it('returns exactly the Job contract (snake_case, every key), 400 for a bad id, 404 for an unknown one', async () => {
    const created = (await (await post({ type: 'catalog' })).json()) as { job: Job };
    const res = await getOne(String(created.job.id));
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(Object.keys(Job.shape).sort());
    expect(Job.strict().parse(body)).toMatchObject({ id: created.job.id, type: 'catalog', status: 'queued', progress_total: null, error: null });
    expect((await getOne('abc')).status).toBe(400);
    expect((await getOne('0')).status).toBe(400);
    expect((await getOne('999')).status).toBe(404);
  });

  it('lists the latest jobs, filtered by status', async () => {
    await post({ type: 'catalog' });
    await post({ type: 'holidays' });
    const all = (await (await listJobs(new Request(`${BASE}/api/jobs`))).json()) as { jobs: Job[] };
    expect(all.jobs.map((j) => j.type)).toEqual(['holidays', 'catalog']);
    const none = (await (await listJobs(new Request(`${BASE}/api/jobs?status=running`))).json()) as { jobs: Job[] };
    expect(none.jobs).toEqual([]);
    expect((await listJobs(new Request(`${BASE}/api/jobs?status=bogus`))).status).toBe(400);
  });
});

describe('enqueueUnique rule guard (decision W4)', () => {
  const broken = () => loadAllRules({ source: brokenThresholdsSource() });

  it('refuses scan, check and season while a rule unit is invalid, naming the unit and field', () => {
    for (const type of ['scan', 'check', 'season']) {
      const res = enqueueUnique(getDbHandle(), type, { handle: 'x' }, { loadRules: broken });
      expect(res).toEqual({ status: 'rules-invalid', errors: ['shared/thresholds › old_sku_max: Invalid input: expected number, received string'] });
    }
    expect(enqueueUnique(getDbHandle(), 'catalog', {}, { loadRules: broken }).status).toBe('created'); // no checks run
    expect(jobCount()).toBe(1);
  });
});
