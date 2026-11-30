// Job `image-import` (Python cli `cmd_image_import`): store the results of a batch (its results/*.json) or of one
// results file. Only paths inside the AI queue are read (symlinks followed and checked); every file is validated
// before anything is stored, and one problem anywhere stores nothing (the job fails listing every problem).

import fs from 'node:fs';
import path from 'node:path';
import { importFiles } from '@/lib/image-check/import';
import { imageJobPayload } from '@/lib/image-check/job-payloads';
import { aiQueueDir, resultsFilesIn } from '@/lib/image-check/queue-paths';
import type { Handler } from '../handler-registry';

export interface ImageImportDeps {
  queueDir: () => string;
}

export const makeImageImportJob = (deps: ImageImportDeps = { queueDir: aiQueueDir }): Handler => async (ctx) => {
  const p = imageJobPayload('image-import', ctx.job.payload);
  const root = deps.queueDir();
  const files = resultsFilesIn(p.path, root);
  const realRoot = fs.realpathSync(root);
  const names = files.map((f) => path.relative(realRoot, f).split(path.sep).join('/'));
  ctx.progress(0, files.length, `Importing ${names.join(', ')}`);
  const res = importFiles(ctx.handle, files, names);
  const c = res.counts;
  return {
    message: `Imported ${res.imported} image checks: PASS ${c.PASS}, FAIL ${c.FAIL}, MANUAL ${c.MANUAL}`,
    imported: res.imported, counts: c, files: names, collection: res.collection, prompt_version: res.prompt_version,
    issues: res.issues.map((r) => ({ handle: r.handle, sku: r.sku, status: r.status, summary: r.summary })),
  };
};
