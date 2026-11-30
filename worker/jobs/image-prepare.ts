// Job `image-prepare` (Python cli `cmd_image_batch`): load a newer Odoo export if there is one (a problem is reported
// and the batch goes on, like Python), download the images of the products that need an image check into
// `ai-queue/<collection>/`, write manifest.json and, above 15 products, the manifest parts of ~25 for the sub-agents.

import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import { defaultFetch, type FetchLike, type NotifyFn, type SleepFn } from '@/lib/domain/injectables';
import { partCount, writeParts } from '@/lib/image-check/batch-files';
import { imageJobPayload } from '@/lib/image-check/job-payloads';
import { buildBatch, type BatchResult } from '@/lib/image-check/manifest';
import { aiQueueDir, RESULTS_DIR } from '@/lib/image-check/queue-paths';
import { batchCollections } from '@/lib/image-check/select';
import { JobStopped } from '@/lib/jobs/progress';
import { ensureOdooLoaded, isOdooProblem } from '@/lib/scan/odoo-sources';
import type { Handler, JobContext } from '../handler-registry';

export interface ImagePrepareDeps {
  fetch: FetchLike;
  sleep: SleepFn;
  queueDir: () => string;
  /** Folder of hand-dropped Odoo exports (default `<data>/odoo`). */
  odooDropDir?: string;
}

const realSleep: SleepFn = (s) => new Promise((r) => setTimeout(r, s * 1000));
export const defaultImagePrepareDeps: ImagePrepareDeps = { fetch: defaultFetch, sleep: realSleep, queueDir: aiQueueDir };

/** Progress from Python's "Images i/n: handle" lines; stops the job at the next line once it is told to stop. */
function imageNotifier(ctx: JobContext): NotifyFn {
  let current = 0;
  let total: number | null = null;
  return (message) => {
    if (ctx.signal.aborted) throw new JobStopped();
    const m = /^Images (\d+)\/(\d+):/.exec(message);
    if (m) [current, total] = [Number(m[1]), Number(m[2])];
    ctx.progress(current, total, message);
  };
}

/** Python `_ensure_odoo`: "ODOO PROBLEM: …" is reported, the batch still runs on the Odoo data already loaded. */
async function ensureOdoo(h: DbHandle, notify: NotifyFn, dropDir: string | undefined): Promise<void> {
  try {
    await ensureOdooLoaded(h, { progress: notify, dropDir });
  } catch (e) {
    if (!isOdooProblem(e)) throw e;
    notify(`ODOO PROBLEM: ${e.message}`);
  }
}

const summaryMessage = (m: BatchResult) =>
  `Products to check: ${m.products.length} (${m.images} images at ${m.width} px wide, ${m.unique_images} unique – repeats are marked 'same_as' and need viewing only once)`;

export const makeImagePrepareJob = (deps: ImagePrepareDeps = defaultImagePrepareDeps): Handler => async (ctx) => {
  const p = imageJobPayload('image-prepare', ctx.job.payload);
  const notify = imageNotifier(ctx);
  await ensureOdoo(ctx.handle, notify, deps.odooDropDir);
  const m = await buildBatch(ctx.handle, p.collection, {
    bubbles: p.bubbles, handles: p.handles, recheck: !p.onlyChanged, noSentiment: p.sentiment === 'exclude',
    onlySentiment: p.sentiment === 'only', limit: p.limit, width: p.width, fetch: deps.fetch, sleep: deps.sleep,
    batchRoot: deps.queueDir(), progress: notify,
  });
  const { manifest_path: manifestPath, skipped, ...manifest } = m;
  const dir = path.dirname(manifestPath);
  const parts = writeParts(dir, manifest, partCount(m.products.length));
  const errors = m.products.flatMap((e) => e.image_errors);
  return {
    message: summaryMessage(m), collection: m.collection, collections: batchCollections(ctx.handle, p.collection, p.bubbles),
    products: m.products.length, images: m.images, unique_images: m.unique_images, width: m.width, prompt_version: m.prompt_version,
    skipped, image_errors: errors.slice(0, 20), image_error_count: errors.length, parts,
    manifest_path: manifestPath, results_dir: path.join(dir, RESULTS_DIR),
  };
};
