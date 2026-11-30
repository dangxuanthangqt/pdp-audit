// Files of a batch folder besides the images: manifest text in Python's `json.dumps(ensure_ascii=False, indent=2)`
// layout, the old results moved aside when a new batch starts, and the manifest split into parts of ~25 products
// for one sub-agent each (the split script of IMAGE_CHECK_NOTES.md, now done by the app).

import fs from 'node:fs';
import path from 'node:path';
import { nowIso } from '@/lib/db/time';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { RESULTS_DIR } from './queue-paths';

/** Up to this many products the main session grades the batch itself (no parts). */
export const SMALL_BATCH = 15;
/** Products per sub-agent part. */
export const PART_SIZE = 25;
const PART_RX = /^manifest-part-\d+\.json$/;

/** `path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")`. */
export function writeJsonFile(file: string, value: unknown): void {
  fs.writeFileSync(file, pyJsonDumps(value, { ensureAscii: false, indent: 2 }), 'utf8');
}

/** `time.strftime('%Y%m%d-%H%M%S')` (local time, PDP_TIMEZONE aware like every stored timestamp). */
const stamp = (): string => nowIso().replace(/[-:]/g, '').replace('T', '-');

function freeName(dir: string, base: string, ext: string): string {
  let name = `${base}${ext}`;
  for (let n = 2; fs.existsSync(path.join(dir, name)); n++) name = `${base}-${n}${ext}`;
  return name;
}

/**
 * A new batch starts with no results: `results.json` (Python) becomes `results-<time>.json`, and a `results/` folder
 * holding files becomes `results-<time>/`, kept for reference. Returns the new names.
 */
export function archiveOldResults(dir: string): string[] {
  const moved: string[] = [];
  const t = stamp();
  const old = path.join(dir, 'results.json');
  if (fs.existsSync(old)) {
    const name = freeName(dir, `results-${t}`, '.json');
    fs.renameSync(old, path.join(dir, name));
    moved.push(name);
  }
  const res = path.join(dir, RESULTS_DIR);
  if (fs.existsSync(res) && fs.readdirSync(res).length > 0) {
    const name = freeName(dir, `results-${t}`, '');
    fs.renameSync(res, path.join(dir, name));
    moved.push(name);
  }
  fs.mkdirSync(res, { recursive: true });
  return moved;
}

/** Number of parts for a batch: none up to SMALL_BATCH products, else one per ~PART_SIZE. */
export const partCount = (products: number): number => (products <= SMALL_BATCH ? 0 : Math.ceil(products / PART_SIZE));

export interface PartInfo {
  file: string;
  products: number;
  /** Images minus the `same_as` copies (Python split script's "images to view"). */
  images_to_view: number;
}

type PartProduct = { images: readonly unknown[]; same_as?: Readonly<Record<string, unknown>> };

/**
 * The split script: `manifest-part-1.json` … `manifest-part-<n>.json` next to manifest.json, each the manifest with a
 * slice of its products in order (size ceil(len / n)), old part files removed first.
 */
export function writeParts(dir: string, manifest: Record<string, unknown> & { products: PartProduct[] }, n: number): PartInfo[] {
  for (const f of fs.readdirSync(dir)) if (PART_RX.test(f)) fs.rmSync(path.join(dir, f));
  const ps = manifest.products;
  if (n <= 0) return [];
  const size = Math.ceil(ps.length / n);
  const out: PartInfo[] = [];
  for (let i = 0; i < n; i++) {
    const part = ps.slice(i * size, (i + 1) * size);
    if (!part.length) break; // the script would write an empty last part for a few sizes; a sub-agent has nothing to do there
    const file = `manifest-part-${i + 1}.json`;
    writeJsonFile(path.join(dir, file), { ...manifest, products: part });
    out.push({ file, products: part.length, images_to_view: part.reduce((s, p) => s + p.images.length - Object.keys(p.same_as ?? {}).length, 0) });
  }
  return out;
}
