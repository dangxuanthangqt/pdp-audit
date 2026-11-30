// What the image-check page shows about a collection's batch folder (new): the manifest summary (when it was
// prepared, with which prompt version, how many products and images), the part files for the sub-agents and the
// results files written so far, ready for "Nhập kết quả".

import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { nowIso } from '@/lib/db/time';
import { batchDir, MANIFEST_FILE, RESULTS_DIR } from './queue-paths';

export interface BatchInfo {
  batch: string;
  /** Absolute folder of the batch (`ai-queue/<collection>` under the project). */
  dir: string;
  /** null when the folder has no readable manifest.json. */
  manifest: { created_at: string; prompt_version: string | null; products: number; images: number; unique_images: number; width: number } | null;
  parts: string[];
  results: { file: string; bytes: number; modified_at: string }[];
}

const ManifestSummary = z.object({
  created_at: z.string(), prompt_version: z.string().nullable().default(null), width: z.number(), images: z.number(),
  unique_images: z.number(), products: z.array(z.unknown()),
});

function manifestSummary(file: string): BatchInfo['manifest'] {
  try {
    const m = ManifestSummary.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
    return { created_at: m.created_at, prompt_version: m.prompt_version, products: m.products.length, images: m.images,
      unique_images: m.unique_images, width: m.width };
  } catch {
    return null;
  }
}

const byNumber = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/** The batch folder of `collection`, or null when no batch was prepared there. */
export function batchInfo(collection: string, root?: string): BatchInfo | null {
  const dir = batchDir(collection, root);
  if (!fs.existsSync(dir)) return null;
  const parts = fs.readdirSync(dir).filter((n) => /^manifest-part-\d+\.json$/.test(n)).sort(byNumber);
  const resDir = path.join(dir, RESULTS_DIR);
  const names = fs.existsSync(resDir) ? fs.readdirSync(resDir).filter((n) => n.toLowerCase().endsWith('.json')).sort(byNumber) : [];
  const results = names.flatMap((file) => {
    const st = fs.lstatSync(path.join(resDir, file));
    return st.isFile() ? [{ file, bytes: st.size, modified_at: nowIso(st.mtime) }] : [];
  });
  return { batch: collection, dir, manifest: manifestSummary(path.join(dir, MANIFEST_FILE)), parts, results };
}
