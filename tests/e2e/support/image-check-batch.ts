// The image-check batch of one collection in the run's AI queue: point the products' images at the https CDN stub,
// read the manifest the prepare job wrote, and write the results file Claude Code would write (valid or broken).

import fs from 'node:fs';
import path from 'node:path';
import { CHECK_KEYS } from '@/lib/image-check/results-schema';
import { runInfo } from './run-info';
import { execute, queryAll } from './test-database';

export const IMAGES_PER_PRODUCT = 2;

/** Every product of the collection now shows two images served by the CDN stub (their content fingerprint changes). */
export function pointImagesAtCdnStub(collection: string): string[] {
  const handles = queryAll<{ handle: string }>('SELECT handle FROM collection_products WHERE collection = ? ORDER BY position', collection).map((r) => r.handle);
  for (const h of handles) {
    const urls = Array.from({ length: IMAGES_PER_PRODUCT }, (_, i) => `${runInfo().cdnUrl}/cdn/${h}/${String(i + 1).padStart(2, '0')}.png`);
    execute('UPDATE products SET image_urls = ? WHERE handle = ?', JSON.stringify(urls), h);
  }
  return handles;
}

export interface ManifestProduct {
  handle: string;
  sku: string;
  fingerprint: string;
  images: string[];
  image_errors: string[];
}

const batchDir = (collection: string) => path.join(runInfo().queueDir, collection);

export function readManifest(collection: string): { products: ManifestProduct[] } {
  return JSON.parse(fs.readFileSync(path.join(batchDir(collection), 'manifest.json'), 'utf8')) as { products: ManifestProduct[] };
}

export function writeResultsFile(collection: string, payload: unknown): void {
  const dir = path.join(batchDir(collection), 'results');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(payload, null, 2));
}

const allPass = () => Object.fromEntries(CHECK_KEYS.map((k) => [k, { status: 'PASS', reason: '' }]));

/** A valid file: the first product fails the subject check (with its reason and a summary), the others pass. */
export function validResults(products: readonly ManifestProduct[]) {
  return {
    results: products.map((p, i) => i === 0
      ? {
        handle: p.handle, sku: p.sku, fingerprint: p.fingerprint, overall: 'FAIL', summary: `E2E: the pictured subject is not the one in the title (${p.handle})`,
        checks: { ...allPass(), subject_match: { status: 'FAIL', reason: 'E2E: the card shows a different subject' } }, observations: {},
      }
      : { handle: p.handle, sku: p.sku, fingerprint: p.fingerprint, overall: 'PASS', summary: '', checks: allPass(), observations: {} }),
  };
}

/** A broken file and every problem the import must list for it (Python's messages). */
export function brokenResults(products: readonly ManifestProduct[]) {
  const [a, , c] = products;
  if (!a || !c) throw new Error('the batch needs three products');
  const missingOne = allPass();
  delete missingOne.wrong_images;
  const payload = {
    results: [
      { handle: a.handle, overall: 'PASS', checks: missingOne },
      { handle: 'no-such-product-e2e', overall: 'PASS', checks: allPass() },
      { handle: c.handle, overall: 'FAIL', checks: { ...allPass(), subject_match: { status: 'FAIL' } } },
    ],
  };
  const problems = [
    `results[0] (${a.handle}): missing check(s) ['wrong_images']`,
    'results[1] (no-such-product-e2e): unknown handle',
    `results[2] (${c.handle}): subject_match is FAIL without a reason`,
    `results[2] (${c.handle}): summary is required when overall is not PASS`,
  ];
  return { payload, problems };
}
