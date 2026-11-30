// Copies the Python tool's HTTP cache (`data/cache/http/<sha1[:2]>/<sha1>.gz`, same layout as lib/fetch/http-cache)
// so offline scans of migrated collections do not ask lovepop.com again. Existing files are never overwritten. The
// cache age is the file mtime, so the copy keeps it: a copied page must not look freshly fetched.

import fs from 'node:fs';
import path from 'node:path';

export interface CacheCopyResult {
  source: string;
  copied: number;
  existing: number;
  ignored: number;
}

const CACHE_FILE = /^[0-9a-f]{40}\.gz$/;
const SHARD = /^[0-9a-f]{2}$/;

/** Copy every `<shard>/<sha1>.gz` file of `srcDir` that `dstDir` lacks. `dryRun` only counts. */
export function copyHttpCache(srcDir: string, dstDir: string, dryRun = false): CacheCopyResult {
  const out: CacheCopyResult = { source: srcDir, copied: 0, existing: 0, ignored: 0 };
  if (!fs.existsSync(srcDir)) return out;
  for (const shard of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!shard.isDirectory() || !SHARD.test(shard.name)) {
      out.ignored++;
      continue;
    }
    for (const f of fs.readdirSync(path.join(srcDir, shard.name), { withFileTypes: true })) {
      if (!f.isFile() || !CACHE_FILE.test(f.name)) {
        out.ignored++;
        continue;
      }
      const dst = path.join(dstDir, shard.name, f.name);
      if (fs.existsSync(dst)) {
        out.existing++;
        continue;
      }
      if (!dryRun) {
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        const src = path.join(srcDir, shard.name, f.name);
        fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL);
        const st = fs.statSync(src);
        fs.utimesSync(dst, st.atime, st.mtime);
      }
      out.copied++;
    }
  }
  return out;
}
