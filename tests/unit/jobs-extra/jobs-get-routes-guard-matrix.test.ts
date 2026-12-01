// GET /api/jobs and GET /api/jobs/:id are refused like every other route: a foreign Host, a cross-site Origin and
// Sec-Fetch-Site: cross-site get 403 before the database is read (reviewer W6). A same-origin request still passes.
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as getJobRoute } from '@/app/api/jobs/[id]/route';
import { GET as listJobs } from '@/app/api/jobs/route';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { getDbHandle } from '@/lib/db/client';
import { tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
const BASE = 'http://127.0.0.1:3000';
let jobId = 0;

beforeEach(() => {
  tmp.useAppDb();
  const res = enqueueUnique(getDbHandle(), 'holidays', {}, { createdBy: 'web' });
  if (res.status !== 'created') throw new Error(`could not queue the fixture job: ${res.status}`);
  jobId = res.job.id;
});

const routes: { name: string; call: (headers: Record<string, string>) => Promise<Response> | Response }[] = [
  { name: 'GET /api/jobs', call: (headers) => listJobs(new Request(`${BASE}/api/jobs`, { headers })) },
  {
    name: 'GET /api/jobs/:id',
    call: (headers) => getJobRoute(new Request(`${BASE}/api/jobs/${jobId}`, { headers }), { params: Promise.resolve({ id: String(jobId) }) }),
  },
];

describe.each(routes)('$name guards', ({ call }) => {
  it.each([
    ['a foreign Host', { host: 'evil.example' }],
    ['a foreign Host with its own Origin', { host: 'evil.example:3000', origin: 'http://evil.example:3000' }],
    ['a cross-site Origin', { host: '127.0.0.1:3000', origin: 'https://evil.example' }],
    ['Sec-Fetch-Site: cross-site', { host: '127.0.0.1:3000', 'sec-fetch-site': 'cross-site' }],
    ['an opaque Origin: null', { host: '127.0.0.1:3000', origin: 'null' }],
  ])('refuses %s with 403', async (_label, headers) => {
    const res = await call(headers);
    expect([res.status, ((await res.json()) as { error: string }).error]).toEqual([403, expect.stringMatching(/localhost|Cross-site/)]);
  });

  it('answers the app\'s own same-origin request with 200', async () => {
    expect((await call({ host: '127.0.0.1:3000', origin: BASE, 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });
});
