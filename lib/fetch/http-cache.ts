// Disk cache of fetched bodies, byte-compatible with the Python tool so the old cache can be copied in:
// `<dir>/<sha1(path)[:2]>/<sha1(path)>.gz`, the gzip of the UTF-8 text, age = file mtime.

import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

export function cachePath(cacheDir: string, requestPath: string): string {
  const key = createHash('sha1').update(requestPath, 'utf8').digest('hex');
  return path.join(cacheDir, key.slice(0, 2), `${key}.gz`);
}

/**
 * The cached text when younger than `maxAgeSeconds`; null without a cache dir / max age, for a missing, expired or
 * unreadable (truncated, not gzip) file: a bad entry is fetched again instead of stopping the job.
 */
export function readCache(cacheDir: string | null, requestPath: string, maxAgeSeconds: number | null): string | null {
  if (cacheDir === null || maxAgeSeconds === null) return null;
  const file = cachePath(cacheDir, requestPath);
  try {
    const ageSeconds = (Date.now() - fs.statSync(file).mtimeMs) / 1000;
    if (ageSeconds > maxAgeSeconds) return null;
    return gunzipSync(fs.readFileSync(file)).toString('utf8');
  } catch {
    return null;
  }
}

/** Write through a temp file so an interrupted scan never leaves a half-written entry. */
export function writeCache(cacheDir: string | null, requestPath: string, text: string): void {
  if (cacheDir === null) return;
  const file = cachePath(cacheDir, requestPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, gzipSync(Buffer.from(text, 'utf8')));
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
