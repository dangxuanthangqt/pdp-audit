// Python `build_batch` / `_manifest_entry`: pick the products of a collection that need an image check, download their
// images (resized by the CDN) into `<batch>/images/<handle>/w<width>/NN.ext`, mark byte-identical files with
// `same_as`, and write manifest.json with Python's keys and layout plus the top-level `prompt_version`.

import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { frontText } from '@/lib/checks/description';
import type { DbHandle } from '@/lib/db/client';
import { collectionProducts } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import { defaultFetch, type FetchLike, type NotifyFn, type SleepFn } from '@/lib/domain/injectables';
import type { ProductRecord } from '@/lib/domain/product';
import { isValidHandle } from '@/lib/fetch/storefront';
import { archiveOldResults, writeJsonFile } from './batch-files';
import { downloadImage, cachedImage, fileHash, IMAGE_INTERVAL, IMAGE_WIDTH } from './download';
import { contentFingerprint } from './fingerprint';
import { dropCached, readSources, writeSources } from './image-sources';
import { PROMPT_VERSION } from './prompt-version';
import { batchDir, IMAGES_DIR, MANIFEST_FILE, RESULTS_DIR } from './queue-paths';
import { batchCollections, rowsOfCollections, selectFromRows, type SelectOptions, type SkipCounts } from './select';

export { batchDir } from './queue-paths';
export { sized } from './download';

export interface ManifestEntry {
  handle: string; sku: string; title: string; configuration: string; product_type: string;
  description_text: string; cover_text: string; inside_text: string; front_text: string;
  personalize_option: boolean | null; fingerprint: string; images: string[]; image_errors: string[];
  same_as: Record<string, string>;
}
export interface Manifest {
  collection: string; created_at: string; prompt_version: string; results_path: string;
  width: number; images: number; unique_images: number; products: ManifestEntry[];
}
/** What build_batch returns: the manifest plus where it was written and what was left out. */
export type BatchResult = Manifest & { manifest_path: string; skipped: SkipCounts };

export interface BuildOptions extends SelectOptions {
  width?: number;
  /** Also the products of the page's bubble collections, each product once (new; Python batches one collection). */
  bubbles?: boolean;
  fetch?: FetchLike;
  sleep?: SleepFn;
  /** Folder of the batches (Python BATCH_ROOT); default the AI queue. */
  batchRoot?: string;
  progress?: NotifyFn;
}

/** A batch that cannot be prepared (Python raises ValueError): the message is shown as is. */
export class BatchProblem extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BatchProblem';
  }
}

const realSleep: SleepFn = (s) => new Promise((r) => setTimeout(r, s * 1000));
const odooOf = (prod: ProductRecord) => (prod.odoo && Object.keys(prod.odoo).length ? prod.odoo : null);

/** `_manifest_entry(prod, files, errors)` (without `same_as`, added by the caller). */
export function manifestEntry(prod: ProductRecord, files: string[], errors: string[]): Omit<ManifestEntry, 'same_as'> {
  const odoo = odooOf(prod);
  return {
    handle: prod.handle, sku: prod.sku || '', title: prod.title || '',
    configuration: odoo?.product_configuration || (odoo ? '' : 'Not in Odoo'),
    product_type: odoo?.product_type || '',
    description_text: prod.description_text || '',
    cover_text: prod.cover_text || '', inside_text: prod.inside_text || '',
    front_text: frontText(prod.description_text) || '', // Loooooong Card: text on the card
    // PDP shows "Personalize (+$5)" = the product has the slide-out note (SAS). null = PDP page not read yet.
    personalize_option: prod.personalize === null || prod.personalize === undefined ? null : Boolean(prod.personalize),
    fingerprint: contentFingerprint(prod),
    images: files, image_errors: errors,
  };
}

async function downloadAll(prod: ProductRecord, dir: string, width: number, fetch: FetchLike, sleep: SleepFn) {
  const files: string[] = [];
  const errors: string[] = [];
  if (!isValidHandle(prod.handle)) return { files, errors: [`not a plain Shopify handle, images not downloaded: ${prod.handle}`] };
  const pdir = path.join(dir, IMAGES_DIR, prod.handle, `w${width}`);
  fs.mkdirSync(pdir, { recursive: true });
  const sources = readSources(pdir);
  for (const [i, url] of prod.image_urls.entries()) {
    const nn = String(i + 1).padStart(2, '0');
    const stem = path.join(pdir, nn);
    // A file is reused only when it came from this very URL; Python reuses `NN.ext` whatever the URL is now.
    if (sources[nn] !== url) {
      dropCached(stem);
      delete sources[nn];
    }
    const wasCached = cachedImage(stem) !== null;
    try {
      files.push(await downloadImage(url, stem, { fetch, sleep, width }));
      if (sources[nn] !== url) {
        sources[nn] = url;
        writeSources(pdir, sources);
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
    if (!wasCached) await sleep(IMAGE_INTERVAL);
  }
  return { files, errors };
}

/** `build_batch(conn, collection, ...)`: download the images, write manifest.json; returns the manifest. */
export async function buildBatch(h: DbHandle, collection: string, opts: BuildOptions = {}): Promise<BatchResult> {
  const width = opts.width ?? IMAGE_WIDTH;
  if (!Number.isInteger(width) || width < 1) throw new BatchProblem(`The image width must be a whole number of pixels, not ${width}`);
  const scanned = h.db.select({ c: collectionProducts.collection }).from(collectionProducts)
    .where(eq(collectionProducts.collection, collection)).limit(1).get();
  if (!scanned) throw new BatchProblem(`Collection '${collection}' has not been scanned yet. Run: scan -c ${collection}`);
  const rows = rowsOfCollections(h, batchCollections(h, collection, Boolean(opts.bubbles)));
  const [products, skipped] = selectFromRows(h, rows, opts);
  const outDir = batchDir(collection, opts.batchRoot);
  fs.mkdirSync(outDir, { recursive: true });
  archiveOldResults(outDir); // a new batch starts a new results folder; the old one is kept for reference
  const fetch = opts.fetch ?? defaultFetch;
  const sleep = opts.sleep ?? realSleep;
  const entries: ManifestEntry[] = [];
  const firstByHash = new Map<string, string>();
  let nImages = 0;
  let nUnique = 0;
  for (const [i, p] of products.entries()) {
    opts.progress?.(`Images ${i + 1}/${products.length}: ${p.handle}`);
    const { files, errors } = await downloadAll(p, outDir, width, fetch, sleep);
    const sameAs: Record<string, string> = {};
    for (const f of files) {
      const hash = fileHash(f);
      nImages += 1;
      const first = firstByHash.get(hash);
      if (first !== undefined) sameAs[f] = first;
      else {
        firstByHash.set(hash, f);
        nUnique += 1;
      }
    }
    entries.push({ ...manifestEntry(p, files, errors), same_as: sameAs });
  }
  const manifest: Manifest = {
    collection, created_at: nowIso(), prompt_version: PROMPT_VERSION, results_path: path.join(outDir, RESULTS_DIR, 'results.json'),
    width, images: nImages, unique_images: nUnique, products: entries,
  };
  const manifestPath = path.join(outDir, MANIFEST_FILE);
  writeJsonFile(manifestPath, manifest);
  return { ...manifest, manifest_path: manifestPath, skipped };
}
