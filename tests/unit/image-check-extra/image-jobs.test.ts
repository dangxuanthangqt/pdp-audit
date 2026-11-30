// The two jobs through the real worker, on fakes only (no network): image-prepare writes the batch and reports
// progress; image-import reads a batch inside the AI queue, stores all or nothing, refuses paths outside it.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { handlers as registry, type HandlerRegistry } from '@/worker/handler-registry';
import { createWorker } from '@/worker/index';
import { makeImageImportJob } from '@/worker/jobs/image-import';
import { makeImagePrepareJob } from '@/worker/jobs/image-prepare';
import { seedWeb } from '../../helpers/builders';
import { noSleep } from '../../helpers/http-fakes';
import { exec, scalar, tmpPathFixture } from '../../helpers/memory-db';
import { fakeCdn, result } from '../image-check/image-check-test-setup';
import { canSymlink } from './symlink-support';

const tmp = tmpPathFixture();

async function run(h: DbHandle, type: string, payload: unknown, handlers: HandlerRegistry) {
  const id = enqueueJob(h.db, { type, payload });
  await createWorker({ handle: h, handlers, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return getJob(h.db, id)!;
}

function setup() {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedWeb(h);
  const root = path.join(dir, 'ai-queue');
  const seen: string[] = [];
  const prepare = makeImagePrepareJob({ fetch: fakeCdn(seen), sleep: noSleep, queueDir: () => root, odooDropDir: path.join(dir, 'odoo') });
  const imp = makeImageImportJob({ queueDir: () => root });
  return { h, root, seen, handlers: { 'image-prepare': prepare, 'image-import': imp } };
}

it('both image job types have a registered handler', () => {
  expect(registry['image-prepare']).toBeTypeOf('function');
  expect(registry['image-import']).toBeTypeOf('function');
});

describe('image-prepare job', () => {
  it('writes the batch, reports progress per product and a summary like Python image-batch', async () => {
    const { h, root, seen, handlers } = setup();
    const job = await run(h, 'image-prepare', { collection: 'xmas', sentiment: 'exclude', limit: 2 }, handlers);
    expect(job.status).toBe('done');
    expect([job.progressCurrent, job.progressTotal, job.progressMessage]).toEqual([2, 2, 'Images 2/2: moose']);
    expect(job.result).toMatchObject({
      message: "Products to check: 2 (3 images at 600 px wide, 1 unique – repeats are marked 'same_as' and need viewing only once)",
      collection: 'xmas', products: 2, images: 3, unique_images: 1, width: 600, parts: [],
      skipped: { done: 0, configuration: 0, already_checked: 0, no_images: 0 },
      image_errors: ['could not download https://cdn/x/moose2.jpg?v=1: HTTP 404'], image_error_count: 1,
      manifest_path: path.join(root, 'xmas', 'manifest.json'), results_dir: path.join(root, 'xmas', 'results'),
    });
    expect(seen.every((u) => u.includes('width=600'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'xmas', 'manifest.json'))).toBe(true);
  });

  it('fails with Python\'s message for an unscanned collection and with the issues of a bad payload', async () => {
    const { h, handlers } = setup();
    expect(await run(h, 'image-prepare', { collection: 'nope' }, handlers))
      .toMatchObject({ status: 'failed', error: "Collection 'nope' has not been scanned yet. Run: scan -c nope" });
    expect(await run(h, 'image-prepare', { collection: '../x', width: 5 }, handlers))
      .toMatchObject({ status: 'failed', error: expect.stringMatching(/^Invalid image-prepare job payload: collection: .*; width: /) });
  });
});

describe('image-import job', () => {
  async function batchWithResults(root: string, files: Record<string, unknown[]>) {
    fs.mkdirSync(path.join(root, 'xmas', 'results'), { recursive: true });
    for (const [name, results] of Object.entries(files)) {
      fs.writeFileSync(path.join(root, 'xmas', 'results', name), JSON.stringify({ collection: 'xmas', checked_at: '2026-12-01T09:00:00', results }));
    }
  }

  it('imports every results file of the batch and reports counts and issues', async () => {
    const { h, root, handlers } = setup();
    const fail = await result('moose', 'LP16002', 'FAIL', { subject_match: { status: 'FAIL', reason: 'A bear' } });
    await batchWithResults(root, { 'part-1.json': [await result('penguin', 'LP16001')], 'part-2.json': [fail] });
    const job = await run(h, 'image-import', { path: 'xmas' }, handlers);
    expect(job.status).toBe('done');
    expect(job.result).toMatchObject({
      message: 'Imported 2 image checks: PASS 1, FAIL 1, MANUAL 0', imported: 2, counts: { PASS: 1, FAIL: 1, MANUAL: 0 },
      files: ['xmas/results/part-1.json', 'xmas/results/part-2.json'], issues: [{ handle: 'moose', sku: 'LP16002', status: 'FAIL', summary: 'see checks' }],
    });
  });

  it('a bad file fails the job with every problem and stores nothing; a path outside the queue is refused', async () => {
    const { h, root, handlers } = setup();
    await batchWithResults(root, { 'part-1.json': [await result('penguin', 'LP16001')], 'part-2.json': [await result('ghost', 'X')] });
    const job = await run(h, 'image-import', { path: 'xmas' }, handlers);
    expect(job).toMatchObject({ status: 'failed', error: 'xmas/results/part-2.json: results.json has problems, nothing was imported:\n  results[0] (ghost): unknown handle' });
    expect(scalar(h, 'SELECT COUNT(*) FROM image_checks')).toBe(0);
    const single = await run(h, 'image-import', { path: 'xmas/results/part-2.json' }, handlers);
    expect(single.error).toBe('results.json has problems, nothing was imported:\n  results[0] (ghost): unknown handle');
    expect(await run(h, 'image-import', { path: '../t.db' }, handlers)).toMatchObject({ status: 'failed', error: expect.stringMatching(/^Invalid image-import job payload: path: /) });
    if (!canSymlink) return;
    exec(h, 'DELETE FROM jobs');
    fs.symlinkSync(path.dirname(root), path.join(root, 'up'));
    expect(await run(h, 'image-import', { path: 'up/t.db' }, handlers)).toMatchObject({ status: 'failed', error: 'Refused: up/t.db points outside the AI queue' });
  });
});
