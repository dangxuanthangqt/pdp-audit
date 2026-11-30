// The four image-check routes called directly (app DB in a temp dir via PDP_DATA_DIR, AI queue via PDP_AI_QUEUE_DIR):
// same localhost / same-origin guard and JSON body rules as the other mutations, jobs queued like POST /api/jobs,
// feedback and status reads. Also: the product API carries the full image-check detail the listing defers.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as productGet } from '@/app/api/products/[handle]/route';
import { GET as feedbackGet, POST as feedbackPost } from '@/app/api/image-check/feedback/route';
import { POST as importPost } from '@/app/api/image-check/import/route';
import { POST as preparePost } from '@/app/api/image-check/prepare/route';
import { GET as statusGet } from '@/app/api/image-check/status/route';
import { closeHandle } from '@/lib/db/client';
import { importResults } from '@/lib/image-check/import';
import { PROMPT_VERSION } from '@/lib/image-check/prompt-version';
import { seedWeb } from '../../helpers/builders';
import { tmpPathFixture } from '../../helpers/memory-db';
import { result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();
const BASE = 'http://127.0.0.1:3000';
const ctx = (p: Record<string, string> = {}) => ({ params: Promise.resolve(p) });
const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(new URL(url, BASE), { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
const get = (url: string) => new Request(new URL(url, BASE));
let queue = '';

beforeEach(() => {
  const file = tmp.useAppDb();
  queue = path.join(path.dirname(file), 'ai-queue');
  process.env.PDP_AI_QUEUE_DIR = queue;
  const c = tmp.connect(file);
  seedWeb(c);
  closeHandle(c);
  return () => void delete process.env.PDP_AI_QUEUE_DIR;
});

async function importPenguin(file: string) {
  const c = tmp.connect(file);
  const p = path.join(queue, 'xmas', 'results', 'part-1.json');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(path.join(queue, 'xmas', 'manifest.json'), JSON.stringify({ prompt_version: PROMPT_VERSION, products: [] }));
  const fail = await result('penguin', 'LP16001', 'FAIL', { subject_match: { status: 'FAIL', reason: 'A moose, not a penguin' } });
  fs.writeFileSync(p, JSON.stringify({ collection: 'xmas', checked_at: '2026-12-01T09:00:00', results: [fail] }));
  await importResults(c, p);
  closeHandle(c);
}

describe('POST /api/image-check/prepare', () => {
  it('queues image-prepare with the normalised payload; the same request again is 409 with that job', async () => {
    const r = await preparePost(post('/api/image-check/prepare', { collection: 'xmas', bubbles: true, sentiment: 'only' }), ctx());
    expect(r.status).toBe(202);
    const { job } = await r.json();
    expect(job).toMatchObject({ type: 'image-prepare', status: 'queued', payload: {
      collection: 'xmas', bubbles: true, handles: null, onlyChanged: true, sentiment: 'only', limit: null, width: 600 } });
    const again = await preparePost(post('/api/image-check/prepare', { sentiment: 'only', bubbles: true, collection: 'xmas', width: 600 }), ctx());
    expect(again.status).toBe(409);
    expect((await again.json()).job.id).toBe(job.id);
  });

  it('400 for a bad body, 415 without JSON, 403 cross-site', async () => {
    expect((await preparePost(post('/api/image-check/prepare', { collection: '../x' }), ctx())).status).toBe(400);
    expect((await preparePost(post('/api/image-check/prepare', { collection: 'xmas', path: '/etc' }), ctx())).status).toBe(400);
    expect((await preparePost(post('/api/image-check/prepare', { collection: 'xmas', limit: 0 }), ctx())).status).toBe(400);
    const text = new Request(new URL('/api/image-check/prepare', BASE), { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain' } });
    expect((await preparePost(text, ctx())).status).toBe(415);
    expect((await preparePost(post('/api/image-check/prepare', { collection: 'xmas' }, { origin: 'https://evil.example' }), ctx())).status).toBe(403);
    expect((await preparePost(post('/api/image-check/prepare', { collection: 'xmas' }, { host: 'evil.example' }), ctx())).status).toBe(403);
  });
});

describe('POST /api/image-check/import', () => {
  it('404 until the batch has results; then queues image-import for the batch or one file of it', async () => {
    const none = await importPost(post('/api/image-check/import', { batch: 'xmas' }), ctx());
    expect([none.status, (await none.json()).error]).toEqual([404, 'Not found in the AI queue: xmas']);
    fs.mkdirSync(path.join(queue, 'xmas', 'results'), { recursive: true });
    fs.writeFileSync(path.join(queue, 'xmas', 'results', 'part-1.json'), '{"results": []}');
    const r = await importPost(post('/api/image-check/import', { batch: 'xmas' }), ctx());
    expect([r.status, (await r.json()).job.payload]).toEqual([202, { path: 'xmas' }]);
    const one = await importPost(post('/api/image-check/import', { batch: 'xmas', file: 'part-1.json' }), ctx());
    expect([one.status, (await one.json()).job.payload]).toEqual([202, { path: 'xmas/results/part-1.json' }]);
    for (const file of ['../t.db', 'part-1.txt', '.hidden.json', 'a/b.json']) {
      expect((await importPost(post('/api/image-check/import', { batch: 'xmas', file }), ctx())).status, file).toBe(400);
    }
    expect((await importPost(post('/api/image-check/import', { batch: 'xmas' }, { 'sec-fetch-site': 'cross-site' }), ctx())).status).toBe(403);
  });
});

describe('/api/image-check/feedback', () => {
  it('POST records a verdict, GET ?handle= reads it, GET alone gives accuracy by prompt version', async () => {
    await importPenguin(path.join(process.env.PDP_DATA_DIR!, 'pdp-audit.db'));
    const r = await feedbackPost(post('/api/image-check/feedback', { handle: 'penguin', checkKey: 'subject_match', verdict: 'incorrect', note: 'It is a penguin' }), ctx());
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body).toMatchObject({ ok: true, handle: 'penguin', prompt_version: PROMPT_VERSION, checked_at: '2026-12-01T09:00:00',
      feedback: { subject_match: { verdict: 'incorrect', note: 'It is a penguin' } } });
    expect(await (await feedbackGet(get('/api/image-check/feedback?handle=penguin'), ctx())).json()).toEqual({ ...body, ok: undefined });
    expect(await (await feedbackGet(get('/api/image-check/feedback'), ctx())).json()).toEqual({ accuracy: [{
      prompt_version: PROMPT_VERSION, judged: 1, correct: 0, incorrect: 1, accuracy: 0, by_check: { subject_match: { correct: 0, incorrect: 1 } } }] });
  });

  it('404 without an image check, 400 for a bad key, verdict or note', async () => {
    expect((await feedbackPost(post('/api/image-check/feedback', { handle: 'tree', checkKey: 'subject_match', verdict: 'correct' }), ctx())).status).toBe(404);
    expect((await feedbackGet(get('/api/image-check/feedback?handle=tree'), ctx())).status).toBe(404);
    expect((await feedbackGet(get('/api/image-check/feedback?handle=../x'), ctx())).status).toBe(400);
    for (const body of [{ handle: 'penguin', checkKey: 'colour', verdict: 'correct' }, { handle: 'penguin', checkKey: 'subject_match', verdict: 'yes' },
      { handle: 'penguin', checkKey: 'subject_match', verdict: 'correct', note: 'x'.repeat(5001) }, { sku: 'LP16001', checkKey: 'subject_match', verdict: 'correct' }]) {
      expect((await feedbackPost(post('/api/image-check/feedback', body), ctx())).status, JSON.stringify(body).slice(0, 60)).toBe(400);
    }
  });
});

describe('GET /api/image-check/status', () => {
  it('progress of the page (and bubbles unless bubbles=0), the batch folder and the current prompt version', async () => {
    const r = await statusGet(get('/api/image-check/status?collection=xmas'), ctx());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({
      prompt_version: PROMPT_VERSION, batch: null,
      status: { collection: 'xmas', bubbles: true, products: 3, checked: 0, pending: 3, pending_sentiment: 0, pending_other: 3,
        collections: [{ handle: 'xmas', label: null, scanned: true, products: 3, pending: 3 }] },
    });
    await importPenguin(path.join(process.env.PDP_DATA_DIR!, 'pdp-audit.db'));
    const after = await (await statusGet(get('/api/image-check/status?collection=xmas&bubbles=0'), ctx())).json();
    expect(after.status).toMatchObject({ bubbles: false, checked: 1, pending: 2 });
    expect(after.batch).toMatchObject({ batch: 'xmas', results: [{ file: 'part-1.json' }] });
    expect((await statusGet(get('/api/image-check/status'), ctx())).status).toBe(400);
    expect((await statusGet(get('/api/image-check/status?collection=xmas&bubbles=maybe'), ctx())).status).toBe(400);
  });
});

it('GET /api/products/[handle] returns the image row with its six verdicts (the listing defers them)', async () => {
  await importPenguin(path.join(process.env.PDP_DATA_DIR!, 'pdp-audit.db'));
  const body = await (await productGet(get('/api/products/penguin'), ctx({ handle: 'penguin' }))).json();
  const row = body.rows.find((x: { item: string }) => x.item === 'image_desc');
  expect(row.detail_deferred).toBeUndefined();
  expect(row).toMatchObject({ status: 'FAIL', reason: 'see checks' });
  expect(row.detail.image_checks).toContainEqual({ label: 'Subject', status: 'FAIL', reason: 'A moose, not a penguin' });
  expect(row.detail.image_checks).toHaveLength(6);
});
