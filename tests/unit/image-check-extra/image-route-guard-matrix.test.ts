// The guard matrix of the four image-check routes, each refused the way the existing mutations are: a foreign Host,
// a cross-site Origin or Sec-Fetch-Site, a non-JSON body, an oversize body. Also the API's own path boundary: a batch
// or handle that is not a plain name, and a results file or batch folder that is a symlink out of the AI queue.
// (image-check-routes.test.ts covers the happy paths and the guards of prepare and import; this file completes the matrix.)
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as feedbackGet, POST as feedbackPost } from '@/app/api/image-check/feedback/route';
import { POST as importPost } from '@/app/api/image-check/import/route';
import { POST as preparePost } from '@/app/api/image-check/prepare/route';
import { GET as statusGet } from '@/app/api/image-check/status/route';
import { closeHandle } from '@/lib/db/client';
import { seedWeb } from '../../helpers/builders';
import { tmpPathFixture } from '../../helpers/memory-db';
import { canSymlink } from './symlink-support';

const tmp = tmpPathFixture();
const BASE = 'http://127.0.0.1:3000';
const ctx = () => ({ params: Promise.resolve({}) });
const MB = 1024 * 1024;
let queue = '';
let outside = '';

beforeEach(() => {
  const file = tmp.useAppDb();
  queue = path.join(path.dirname(file), 'ai-queue');
  outside = path.dirname(file);
  process.env.PDP_AI_QUEUE_DIR = queue;
  fs.mkdirSync(path.join(queue, 'xmas', 'results'), { recursive: true });
  fs.writeFileSync(path.join(queue, 'xmas', 'results', 'part-1.json'), '{"results": []}');
  const c = tmp.connect(file);
  seedWeb(c);
  closeHandle(c);
  return () => void delete process.env.PDP_AI_QUEUE_DIR;
});

type Call = (r: Request, c: ReturnType<typeof ctx>) => Promise<Response>;
const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(new URL(url, BASE), { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
const get = (url: string, headers: Record<string, string> = {}) => new Request(new URL(url, BASE), { headers });

const mutations: { route: string; url: string; body: Record<string, unknown>; call: Call }[] = [
  { route: 'prepare', url: '/api/image-check/prepare', body: { collection: 'xmas' }, call: preparePost },
  { route: 'import', url: '/api/image-check/import', body: { batch: 'xmas' }, call: importPost },
  { route: 'feedback', url: '/api/image-check/feedback', body: { handle: 'penguin', checkKey: 'subject_match', verdict: 'correct' }, call: feedbackPost },
];

describe.each(mutations)('POST /api/image-check/$route guards', ({ url, body, call }) => {
  it('refuses a foreign Host, a cross-site Origin and Sec-Fetch-Site: cross-site with 403', async () => {
    expect((await call(post(url, body, { host: 'evil.example' }), ctx())).status).toBe(403);
    expect((await call(post(url, body, { origin: 'https://evil.example' }), ctx())).status).toBe(403);
    expect((await call(post(url, body, { 'sec-fetch-site': 'cross-site' }), ctx())).status).toBe(403);
  });

  it('refuses a body that is not application/json with 415', async () => {
    const text = new Request(new URL(url, BASE), { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'text/plain' } });
    expect((await call(text, ctx())).status).toBe(415);
  });

  it('refuses a body over 1 MB with 413 before it is parsed', async () => {
    const r = await call(post(url, { ...body, pad: 'x'.repeat(MB) }), ctx());
    expect([r.status, (await r.json()).error]).toEqual([413, 'Request body too large.']);
  });
});

describe('GET /api/image-check/status and feedback guards', () => {
  it.each([
    ['status', '/api/image-check/status?collection=xmas', statusGet],
    ['feedback', '/api/image-check/feedback?handle=penguin', feedbackGet],
  ])('%s: a foreign Host and Sec-Fetch-Site: cross-site are refused with 403', async (_name, url, call) => {
    expect((await call(get(url, { host: 'evil.example' }), ctx())).status).toBe(403);
    expect((await call(get(url, { 'sec-fetch-site': 'cross-site' }), ctx())).status).toBe(403);
  });
});

describe('the API path boundary', () => {
  it.each(['../xmas', '/etc', 'xmas/../../x', 'a/b', ''])('import: batch %j is a 400, never a path', async (batch) => {
    expect((await importPost(post('/api/image-check/import', { batch }), ctx())).status).toBe(400);
  });

  it('import: a file name with a slash, a dot-dot or a leading dot is a 400', async () => {
    for (const file of ['../part-1.json', 'results/part-1.json', '..json', '.part-1.json']) {
      expect((await importPost(post('/api/image-check/import', { batch: 'xmas', file }), ctx())).status, file).toBe(400);
    }
  });

  it('feedback and prepare: a handle or collection that is a path is a 400', async () => {
    expect((await feedbackPost(post('/api/image-check/feedback', { handle: '../penguin', checkKey: 'subject_match', verdict: 'correct' }), ctx())).status).toBe(400);
    expect((await preparePost(post('/api/image-check/prepare', { collection: '/etc' }), ctx())).status).toBe(400);
  });

  it.skipIf(!canSymlink)('import: a results file that is a symlink out of the queue is a 404 and queues nothing', async () => {
    fs.writeFileSync(path.join(outside, 'secret.json'), '{"results": []}');
    fs.symlinkSync(path.join(outside, 'secret.json'), path.join(queue, 'xmas', 'results', 'link.json'));
    const r = await importPost(post('/api/image-check/import', { batch: 'xmas', file: 'link.json' }), ctx());
    const body = await r.json();
    expect(r.status).toBe(404);
    expect(body.error).toMatch(/points outside the AI queue/);
    expect(body.job).toBeUndefined();
  });

  it.skipIf(!canSymlink)('import: a batch folder that is a symlink to a folder outside the queue is a 404', async () => {
    const elsewhere = path.join(outside, 'elsewhere');
    fs.mkdirSync(path.join(elsewhere, 'results'), { recursive: true });
    fs.writeFileSync(path.join(elsewhere, 'results', 'part-1.json'), '{"results": []}');
    fs.symlinkSync(elsewhere, path.join(queue, 'linked'));
    const r = await importPost(post('/api/image-check/import', { batch: 'linked' }), ctx());
    expect(r.status).toBe(404);
    expect((await r.json()).job).toBeUndefined();
  });
});
