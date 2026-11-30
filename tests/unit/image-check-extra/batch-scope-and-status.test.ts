// A batch over a page and its bubbles takes each product once; a new batch moves old results aside; parts of ~25;
// image-status per page and bubble (Python cmd_image_status) and what the page needs to know about a batch folder.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { batchInfo } from '@/lib/image-check/batch-info';
import { partCount } from '@/lib/image-check/batch-files';
import { importResults } from '@/lib/image-check/import';
import { buildBatch } from '@/lib/image-check/manifest';
import { PROMPT_VERSION } from '@/lib/image-check/prompt-version';
import { imageStatus } from '@/lib/image-check/status';
import { seedWeb } from '../../helpers/builders';
import { noSleep } from '../../helpers/http-fakes';
import { exec, tmpPathFixture } from '../../helpers/memory-db';
import { fakeCdn, result } from '../image-check/image-check-test-setup';

const tmp = tmpPathFixture();

function setup() {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedWeb(h); // xmas: penguin, moose, tree
  exec(h, "INSERT INTO products(handle, sku, title, image_urls) VALUES('gift', 'LP9', 'Gift Card', ?)", JSON.stringify(['https://cdn/x/gift1.jpg']));
  exec(h, "INSERT INTO collection_children(parent, child, position, label, source) VALUES('xmas','funny',0,'Funny','page'),('xmas','never-scanned',1,NULL,'page')");
  exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('funny','moose',0),('funny','gift',1)");
  exec(h, "UPDATE odoo_products SET data=json_set(data, '$.product_configuration', 'Lovepop & Sentiment Card') WHERE sku='LP16003'");
  return { h, root: path.join(dir, 'q') };
}

describe('batch scope', () => {
  it('page + bubbles: page order first, each product once', async () => {
    const { h, root } = setup();
    const seen: string[] = [];
    const m = await buildBatch(h, 'xmas', { bubbles: true, fetch: fakeCdn(seen), sleep: noSleep, batchRoot: root });
    expect(m.products.map((e) => e.handle)).toEqual(['penguin', 'moose', 'tree', 'gift']);
    expect(m.collection).toBe('xmas');
    expect(m.products[3]!.images[0]).toBe(path.join(root, 'xmas', 'images', 'gift', 'w600', '01.jpg'));
    expect(m.results_path).toBe(path.join(root, 'xmas', 'results', 'results.json'));
    expect((await buildBatch(h, 'xmas', { fetch: fakeCdn([]), sleep: noSleep, batchRoot: root })).products.map((e) => e.handle))
      .toEqual(['penguin', 'moose', 'tree']);
  });

  it('a new batch moves the earlier results aside and starts an empty results folder', async () => {
    const { h, root } = setup();
    const dir = path.join(root, 'xmas');
    fs.mkdirSync(path.join(dir, 'results'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'results', 'part-1.json'), '{}');
    fs.writeFileSync(path.join(dir, 'results.json'), '{}');
    await buildBatch(h, 'xmas', { fetch: fakeCdn([]), sleep: noSleep, batchRoot: root });
    const names = fs.readdirSync(dir).sort();
    expect(fs.readdirSync(path.join(dir, 'results'))).toEqual([]);
    expect(names.filter((n) => /^results-\d{8}-\d{6}$/.test(n))).toHaveLength(1);
    expect(names.filter((n) => /^results-\d{8}-\d{6}\.json$/.test(n))).toHaveLength(1);
  });

  it('parts: none up to 15 products (graded in the main session), else one per ~25', () => {
    expect([0, 15, 16, 25, 26, 125, 130].map(partCount)).toEqual([0, 0, 1, 1, 2, 5, 6]);
  });

  it('refuses a collection that was never scanned, with the message of the check job', async () => {
    const { h, root } = setup();
    await expect(buildBatch(h, 'never-scanned', { batchRoot: root })).rejects.toThrow("Collection 'never-scanned' has not been scanned yet. Run: scan -c never-scanned");
  });
});

describe('image status and batch info', () => {
  it('counts per page and bubble, pending split into sentiment sets and others', async () => {
    const { h, root } = setup();
    const p = path.join(root, 'r.json');
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(p, JSON.stringify({ results: [await result('penguin', 'LP16001')] }));
    await importResults(h, p);
    expect(imageStatus(h, 'xmas')).toEqual({
      collection: 'xmas', bubbles: true, products: 4, checked: 1, pending: 3, pending_sentiment: 1, pending_other: 2,
      collections: [
        { handle: 'xmas', label: null, scanned: true, products: 3, pending: 2 },
        { handle: 'funny', label: 'Funny', scanned: true, products: 2, pending: 2 },
        { handle: 'never-scanned', label: null, scanned: false, products: 0, pending: 0 },
      ],
    });
    expect(imageStatus(h, 'xmas', { bubbles: false })).toMatchObject({ bubbles: false, products: 3, pending: 2, collections: [{ handle: 'xmas' }] });
  });

  it('batch info: none before a batch; then the manifest summary, parts and results files', async () => {
    const { h, root } = setup();
    expect(batchInfo('xmas', root)).toBeNull();
    await buildBatch(h, 'xmas', { fetch: fakeCdn([]), sleep: noSleep, batchRoot: root });
    fs.writeFileSync(path.join(root, 'xmas', 'manifest-part-1.json'), '{}');
    fs.writeFileSync(path.join(root, 'xmas', 'results', 'part-1.json'), '{"results": []}');
    const info = batchInfo('xmas', root)!;
    expect(info).toMatchObject({
      batch: 'xmas', dir: path.join(root, 'xmas'),
      manifest: { prompt_version: PROMPT_VERSION, products: 3, images: 5, unique_images: 1, width: 600 },
      parts: ['manifest-part-1.json'], results: [{ file: 'part-1.json', bytes: 15 }],
    });
    expect(info.manifest!.created_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
    expect(info.results[0]!.modified_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
  });
});
