// The image download refuses non-https, hosts that are not allowed (PDP_IMAGE_HOSTS) and oversized images (new).
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FetchLike } from '@/lib/domain/injectables';
import { downloadImage } from '@/lib/image-check/download';
import { MAX_IMAGE_BYTES } from '@/lib/image-check/image-download-guard';
import { buildBatch } from '@/lib/image-check/manifest';
import { noSleep, statusResponse } from '../../helpers/http-fakes';
import { exec, tmpPathFixture } from '../../helpers/memory-db';
import { seedWeb } from '../../helpers/builders';

const tmp = tmpPathFixture();
const bytes = (s: string) => new TextEncoder().encode(s);
afterEach(() => vi.unstubAllEnvs());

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

describe('download guard', () => {
  const stem = () => path.join(tmp.tmpPath(), '01');
  const opts = (fetch: FetchLike) => ({ fetch, sleep: noSleep });

  it('refuses http and hosts that are not allowed, without a request, as a download error', async () => {
    vi.stubEnv('PDP_IMAGE_HOSTS', '');
    const seen: string[] = [];
    await expect(downloadImage('http://cdn.shopify.com/a.jpg', stem(), opts(cdn(seen)))).rejects.toThrow(
      'could not download http://cdn.shopify.com/a.jpg: refused (not https: http)');
    await expect(downloadImage('https://evil.example/a.jpg', stem(), opts(cdn(seen)))).rejects.toThrow(
      'could not download https://evil.example/a.jpg: refused (host not allowed: evil.example)');
    await expect(downloadImage('https://cdn.shopify.com.evil.example/a.jpg', stem(), opts(cdn(seen)))).rejects.toThrow('host not allowed');
    expect(seen).toEqual([]);
    await expect(downloadImage('https://cdn.shopify.com/a.jpg', stem(), opts(cdn(seen)))).resolves.toMatch(/01\.jpg$/);
  });

  it('PDP_IMAGE_HOSTS replaces the default list', async () => {
    vi.stubEnv('PDP_IMAGE_HOSTS', ' images.example , other.example ');
    await expect(downloadImage('https://images.example/a.jpg', stem(), opts(cdn([])))).resolves.toMatch(/01\.jpg$/);
    await expect(downloadImage('https://cdn.shopify.com/a.jpg', stem(), opts(cdn([])))).rejects.toThrow('host not allowed');
  });

  it('a refused URL becomes an image error of the batch, the other images are still taken', async () => {
    const { h, root } = setup();
    exec(h, 'UPDATE products SET image_urls=? WHERE handle=?', JSON.stringify(['http://cdn/x/a.jpg', 'https://cdn/x/b.jpg']), 'tree');
    const m = await buildBatch(h, 'xmas', { fetch: cdn([]), sleep: noSleep, batchRoot: root });
    const tree = m.products.find((p) => p.handle === 'tree')!;
    expect(tree.image_errors).toEqual(['could not download http://cdn/x/a.jpg: refused (not https: http)']);
    expect(tree.images).toEqual([path.join(w600(root, 'tree'), '02.jpg')]);
  });

  it('redirects are followed by hand and every hop must be allowed', async () => {
    const go = (to: string): FetchLike => (req) =>
      req.url.includes('/hop') ? statusResponse(302, { location: to }) : cdn([])(req);
    await expect(downloadImage('https://cdn/hop.jpg', stem(), opts(go('/final.jpg')))).resolves.toMatch(/01\.jpg$/);
    const seen: string[] = [];
    const leaking: FetchLike = (req) => { seen.push(req.url); return statusResponse(302, { location: 'http://169.254.169.254/latest' }); };
    await expect(downloadImage('https://cdn/hop.jpg', stem(), opts(leaking))).rejects.toThrow('refused (not https: http)');
    expect(seen).toHaveLength(1);
    const loop: FetchLike = () => statusResponse(302, { location: 'https://cdn/hop.jpg' });
    await expect(downloadImage('https://cdn/hop.jpg', stem(), opts(loop))).rejects.toThrow('too many redirects');
  });

  it('refuses an image over the size cap by content-length and while streaming', async () => {
    const declared: FetchLike = () => statusResponse(200, { 'content-length': String(MAX_IMAGE_BYTES + 1) }, bytes('x'));
    await expect(downloadImage('https://cdn/big.jpg', stem(), opts(declared))).rejects.toThrow('refused (image larger than');

    let pulled = 0;
    const streaming: FetchLike = () => new Response(new ReadableStream<Uint8Array>({
      pull(c) {
        pulled += 1;
        if (pulled > 100) c.close(); else c.enqueue(new Uint8Array(1024 * 1024));
      },
    }), { status: 200, headers: { 'content-type': 'image/jpeg' } }); // no content-length
    const s = stem();
    await expect(downloadImage('https://cdn/big.jpg', s, opts(streaming))).rejects.toThrow('refused (image larger than');
    expect(pulled).toBeLessThan(30); // stopped reading soon after the cap
    expect(fs.existsSync(`${s}.jpg`)).toBe(false);
  });
});
