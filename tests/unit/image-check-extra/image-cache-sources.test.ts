// The image cache is tied to the URL it was filled from (new: Python reuses NN.ext blindly). File names and manifest stay Python's.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FetchLike } from '@/lib/domain/injectables';
import { buildBatch } from '@/lib/image-check/manifest';
import { noSleep, statusResponse } from '../../helpers/http-fakes';
import { exec, tmpPathFixture } from '../../helpers/memory-db';
import { seedWeb } from '../../helpers/builders';

const tmp = tmpPathFixture();
const bytes = (s: string) => new TextEncoder().encode(s);

/** The CDN serves the URL's own file name as the image bytes, and records every request. */
const cdn = (seen: string[]): FetchLike => (req) => {
  seen.push(req.url);
  return statusResponse(200, { 'content-type': 'image/jpeg' }, bytes(new URL(req.url).pathname));
};

function setup() {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedWeb(h);
  return { h, root: path.join(dir, 'q') };
}
const w600 = (root: string, handle: string) => path.join(root, 'xmas', 'images', handle, 'w600');

describe('image cache is tied to its source URL', () => {
  it('a changed image URL is downloaded again into the same NN file name', async () => {
    const { h, root } = setup();
    await buildBatch(h, 'xmas', { fetch: cdn([]), sleep: noSleep, batchRoot: root });
    const file = path.join(w600(root, 'penguin'), '01.jpg');
    expect(fs.readFileSync(file, 'utf8')).toBe('/x/penguin1.jpg');

    exec(h, 'UPDATE products SET image_urls=? WHERE handle=?', JSON.stringify(['https://cdn/x/new-front.jpg', 'https://cdn/x/penguin2.jpg?v=1']), 'penguin');
    const seen: string[] = [];
    const m = await buildBatch(h, 'xmas', { fetch: cdn(seen), sleep: noSleep, batchRoot: root });

    expect(fs.readFileSync(file, 'utf8')).toBe('/x/new-front.jpg'); // old code kept '/x/penguin1.jpg'
    expect(m.products.find((p) => p.handle === 'penguin')!.images).toEqual([file, path.join(w600(root, 'penguin'), '02.jpg')]);
    expect(seen.filter((u) => u.includes('new-front'))).toHaveLength(1);
    expect(seen.filter((u) => u.includes('penguin2'))).toHaveLength(0); // position 2 did not change: reused
  });

  it('an unchanged URL is reused, a cache without sources.json is downloaded again', async () => {
    const { h, root } = setup();
    await buildBatch(h, 'xmas', { fetch: cdn([]), sleep: noSleep, batchRoot: root });
    const sidecar = path.join(w600(root, 'moose'), 'sources.json');
    expect(JSON.parse(fs.readFileSync(sidecar, 'utf8'))).toEqual({ '01': 'https://cdn/x/moose1.jpg?v=1', '02': 'https://cdn/x/moose2.jpg?v=1' });

    const again: string[] = [];
    await buildBatch(h, 'xmas', { fetch: cdn(again), sleep: noSleep, batchRoot: root });
    expect(again).toEqual([]);

    fs.rmSync(sidecar);
    const legacy: string[] = [];
    await buildBatch(h, 'xmas', { fetch: cdn(legacy), sleep: noSleep, batchRoot: root });
    expect(legacy.filter((u) => u.includes('moose'))).toHaveLength(2);
    expect(fs.existsSync(sidecar)).toBe(true);
  });
});
