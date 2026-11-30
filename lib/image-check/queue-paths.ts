// The `ai-queue/` folder Claude Code works in (Python `BATCH_ROOT`, data/cache/image_batches). One batch per
// collection: `ai-queue/<collection>/` holds manifest.json, manifest-part-N.json, images/<handle>/w600/NN.ext and
// results/*.json. Only files that resolve inside the queue folder (after following symlinks) are ever read for import.

import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { isValidHandle } from '@/lib/fetch/storefront';

export const MANIFEST_FILE = 'manifest.json';
export const IMAGES_DIR = 'images';
export const RESULTS_DIR = 'results';

/** Env PDP_AI_QUEUE_DIR, else `<project root>/ai-queue` (git-ignored; Claude Code reads it as `ai-queue/`). */
export function aiQueueDir(): string {
  const fromEnv = process.env.PDP_AI_QUEUE_DIR?.trim();
  return fromEnv ? path.resolve(fromEnv) : path.join(getProjectRoot(), 'ai-queue');
}

/** `batch_dir(collection)`: `<queue>/<collection>`. A collection must be a plain handle (no "/" or ".."). */
export function batchDir(collection: string, root: string = aiQueueDir()): string {
  if (!isValidHandle(collection)) throw new Error(`Not a collection handle: ${JSON.stringify(collection).slice(0, 80)}`);
  return path.join(path.resolve(root), collection);
}

/** A path refused at the import boundary (outside the queue, missing, not a JSON file). */
export class QueuePathRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QueuePathRefused';
  }
}

const isInside = (parent: string, child: string): boolean => {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

/** A queue-relative path as stored in a job payload: forward slashes, no "..", not absolute, no NUL. */
export function isQueueRelative(rel: string): boolean {
  if (!rel || rel.includes('\0') || path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) return false;
  return rel.split(/[\\/]+/).every((seg) => seg !== '..');
}

/** `abs` (a path the user typed) as a path relative to the queue, or QueuePathRefused when it lies outside. */
export function toQueueRelative(abs: string, root: string = aiQueueDir()): string {
  const full = path.resolve(abs);
  if (!isInside(path.resolve(root), full)) throw new QueuePathRefused(`Only files inside ${root} can be imported: ${full}`);
  return path.relative(path.resolve(root), full).split(path.sep).join('/');
}

/**
 * The real path of `rel` inside the queue: resolved, symlinks followed, and still inside the queue's real path.
 * Throws QueuePathRefused for a path that escapes (traversal or a symlink pointing out) or does not exist.
 */
export function resolveInQueue(rel: string, root: string = aiQueueDir()): string {
  if (!isQueueRelative(rel)) throw new QueuePathRefused(`Not a path inside the AI queue: ${JSON.stringify(rel).slice(0, 200)}`);
  const base = path.resolve(root);
  const target = path.resolve(base, rel);
  if (!isInside(base, target)) throw new QueuePathRefused(`Not a path inside the AI queue: ${rel}`);
  let real: string;
  try {
    real = fs.realpathSync(target);
  } catch {
    throw new QueuePathRefused(`Not found in the AI queue: ${rel}`);
  }
  if (!isInside(fs.realpathSync(base), real)) throw new QueuePathRefused(`Refused: ${rel} points outside the AI queue`);
  return real;
}

/**
 * The results files of one import: `rel` is a `.json` file, or a batch folder whose `results/*.json` are read in
 * natural order (part-2 before part-10). Every file is resolved like `resolveInQueue`.
 */
export function resultsFilesIn(rel: string, root: string = aiQueueDir()): string[] {
  const real = resolveInQueue(rel, root);
  const stat = fs.statSync(real);
  if (stat.isFile()) {
    if (!real.toLowerCase().endsWith('.json')) throw new QueuePathRefused(`Not a .json results file: ${rel}`);
    return [real];
  }
  const dir = path.join(real, RESULTS_DIR);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.json')) : [];
  names.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const relDir = `${rel.replace(/[\\/]+$/, '')}/${RESULTS_DIR}`;
  const files = names.map((n) => resolveInQueue(`${relDir}/${n}`, root)).filter((f) => fs.statSync(f).isFile());
  if (!files.length) throw new QueuePathRefused(`No results file in ${relDir}/ yet`);
  return files;
}
