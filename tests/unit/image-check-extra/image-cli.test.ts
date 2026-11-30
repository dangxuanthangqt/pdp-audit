// `npm run cli -- image-status | image-batch | image-import` (Python cli.py cmd_image_*): the batch and the import run
// as jobs on the shared queue (in-process here, fake CDN), the output reads like Python's.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { makeCliContext } from '@/lib/jobs/cli-runner';
import { imageCommands } from '@/scripts/cli/image-commands';
import { createWorker } from '@/worker/index';
import { makeImageImportJob } from '@/worker/jobs/image-import';
import { makeImagePrepareJob } from '@/worker/jobs/image-prepare';
import { seedWeb } from '../../helpers/builders';
import { noSleep } from '../../helpers/http-fakes';
import { exec, scalar, tmpPathFixture } from '../../helpers/memory-db';
import { fakeCdn, result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();
let h: DbHandle;
let queue: string;
beforeEach(() => {
  const file = tmp.useAppDb();
  queue = path.join(path.dirname(file), 'ai-queue');
  process.env.PDP_AI_QUEUE_DIR = queue;
  h = tmp.connect(file);
  seedWeb(h);
  return () => void delete process.env.PDP_AI_QUEUE_DIR;
});

const command = (name: string) => imageCommands.find((c) => c.name === name)!;
function cli() {
  const out: string[] = [];
  const handlers = {
    'image-prepare': makeImagePrepareJob({ fetch: fakeCdn([]), sleep: noSleep, queueDir: () => queue }),
    'image-import': makeImageImportJob({ queueDir: () => queue }),
  };
  const ctx = makeCliContext(h, (m) => out.push(m), (log) => createWorker({ handle: h, log, handlers, pollMs: 5, heartbeatMs: 60_000 }));
  return { ctx, out };
}

describe('image CLI commands', () => {
  it('image-status: Python layout, page + bubbles', async () => {
    exec(h, "INSERT INTO collection_children(parent, child, position, label, source) VALUES('xmas','funny',0,'Funny','page')");
    exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('funny','moose',0)");
    const { ctx, out } = cli();
    expect(await command('image-status').run(['-c', 'xmas'], ctx)).toBe(0);
    expect(out).toEqual([
      'xmas + bubbles: 3 products, 0 image-checked, 3 pending (0 sentiment sets, 3 others)',
      `  ${'xmas'.padEnd(45)}     3 products      3 pending`,
      `  ${'funny'.padEnd(45)}     1 products      1 pending`,
    ]);
    out.length = 0;
    await command('image-status').run(['-c', 'https://www.lovepop.com/collections/xmas', '--no-bubbles'], ctx);
    expect(out[0]).toBe('xmas: 3 products, 0 image-checked, 3 pending (0 sentiment sets, 3 others)');
  });

  it('image-batch: prepares the batch as a job and prints what Python prints, plus where the results go', async () => {
    const { ctx, out } = cli();
    expect(await command('image-batch').run(['-c', 'xmas', '--limit', '2', '--handle', 'penguin', '--handle', 'moose'], ctx)).toBe(0);
    expect(out).toEqual(expect.arrayContaining([
      "Products to check: 2 (3 images at 600 px wide, 1 unique – repeats are marked 'same_as' and need viewing only once)",
      'Left out: done 0, configuration not audited 0, already checked and unchanged 0, no images 0',
      'Image download problems: 1 -> could not download https://cdn/x/moose2.jpg?v=1: HTTP 404',
      'No parts: 2 products, grade them from manifest.json (15 or fewer)',
      `Manifest: ${path.join(queue, 'xmas', 'manifest.json')}`,
    ]));
    expect(out.at(-1)).toBe(`Write results to: ${path.join(queue, 'xmas', 'results')}${path.sep} (results.json, or part-N.json for part N)`);
    expect(fs.existsSync(path.join(queue, 'xmas', 'manifest.json'))).toBe(true);
  });

  it('image-batch refuses bad options and reports an unscanned collection like Python (exit 1)', async () => {
    const { ctx, out } = cli();
    await expect(command('image-batch').run(['-c', 'xmas', '--no-sentiment', '--only-sentiment'], ctx)).rejects.toThrow(/cannot be combined/);
    await expect(command('image-batch').run(['-c', 'xmas', '--limit', 'ten'], ctx)).rejects.toThrow(/--limit/);
    await expect(command('image-batch').run([], ctx)).rejects.toThrow(/needs --collection/);
    expect(await command('image-batch').run(['-c', 'nope'], ctx)).toBe(1);
    expect(out.at(-1)).toBe("Collection 'nope' has not been scanned yet. Run: scan -c nope");
  });

  it('image-import: a results file inside the queue is imported; Python lines for the issues; outside the queue refused', async () => {
    const { ctx, out } = cli();
    const file = path.join(queue, 'xmas', 'results', 'part-1.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const fail = await result('moose', 'LP16002', 'FAIL', { subject_match: { status: 'FAIL', reason: 'A bear' } });
    fs.writeFileSync(file, JSON.stringify({ collection: 'xmas', results: [await result('penguin', 'LP16001'), fail] }));
    expect(await command('image-import').run([file], ctx)).toBe(0);
    expect(out.slice(-2)).toEqual(['Imported 2 image checks: PASS 1, FAIL 1, MANUAL 0', '  [FAIL] LP16002: see checks']);
    expect(scalar(h, 'SELECT COUNT(*) FROM image_checks')).toBe(2);
    const outside = path.join(path.dirname(queue), 'r.json');
    fs.writeFileSync(outside, '{"results": []}');
    expect(await command('image-import').run([outside], ctx)).toBe(1);
    expect(out.at(-1)).toMatch(/^Only files inside .* can be imported: /);
    fs.writeFileSync(file, JSON.stringify({ results: [await result('ghost', 'X')] }));
    expect(await command('image-import').run([file], ctx)).toBe(1);
    expect(out.at(-1)).toBe('results.json has problems, nothing was imported:\n  results[0] (ghost): unknown handle');
  });
});
