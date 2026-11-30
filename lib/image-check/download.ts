// Image download for the image check (Python `_sized`, `_cached`, `_download`, `_file_hash`): one image of a PDP,
// resized by the Shopify CDN (`?width=600`), stored as `<stem>.<ext>` by content type and reused when already there.
// The CDN is cdn.shopify.com, not lovepop.com: no polite client, only a short pause between downloads (caller).

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { FetchLike, SleepFn } from '@/lib/domain/injectables';
import { USER_AGENT } from '@/lib/fetch/fetch-config';

/** Vi 2026-11-30: 600 px wide (was 1024) to cut the token cost of viewing images; 1024 only for tiny text. */
export const IMAGE_WIDTH = 600;
/** Seconds between image downloads (cdn.shopify.com, not lovepop.com). */
export const IMAGE_INTERVAL = 0.25;
export const EXT_BY_TYPE: Readonly<Record<string, string>> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif',
};
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const TIMEOUT_MS = 60_000;

/** `_sized(url, width)`: drop any `width=` parameter, then set ours. */
export function sized(url: string, width: number = IMAGE_WIDTH): string {
  const base = url.replace(/([?&])width=\d+&?/g, '$1').replace(/[?&]+$/, '');
  return `${base}${base.includes('?') ? '&' : '?'}width=${width}`;
}

/** `_cached(dest_stem)`: the file already downloaded for this stem (any known extension, not empty), or null. */
export function cachedImage(stem: string): string | null {
  for (const ext of Object.values(EXT_BY_TYPE)) {
    const p = stem + ext;
    try {
      if (fs.statSync(p).size > 0) return p;
    } catch {
      // not there with this extension
    }
  }
  return null;
}

/** `_file_hash(p)`: sha1 of the bytes, 16 hex characters (identical files share it). */
export const fileHash = (file: string): string => createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 16);

const errorText = (e: unknown): string => {
  if (!(e instanceof Error)) return String(e);
  const cause = e.cause instanceof Error ? e.cause.message : null;
  return cause && cause !== e.message ? `${e.message}: ${cause}` : e.message;
};

/** Written next to the target, then renamed: an interrupted write never leaves a truncated file that counts as cached. */
function writeAtomically(file: string, bytes: Buffer): void {
  const tmp = `${file}.part`;
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, file);
}

export interface DownloadOptions {
  fetch: FetchLike;
  sleep: SleepFn;
  width?: number;
}

/**
 * `_download(client, url, dest_stem)`: the cached file, or the image fetched (3 attempts; transport errors and
 * 429/5xx are retried after 1, 2, 4 s) and stored by content type. Throws `could not download <url>: <last error>`.
 */
export async function downloadImage(url: string, stem: string, opts: DownloadOptions): Promise<string> {
  const cached = cachedImage(stem);
  if (cached !== null) return cached;
  let last: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    let status: number;
    let bytes: Buffer | null = null;
    let ctype = '';
    try {
      const r = await opts.fetch(new Request(sized(url, opts.width ?? IMAGE_WIDTH), {
        headers: { 'user-agent': USER_AGENT }, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS),
      }));
      status = r.status;
      if (status === 200) {
        ctype = (r.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
        bytes = Buffer.from(await r.arrayBuffer());
      } else {
        await r.body?.cancel().catch(() => undefined);
      }
    } catch (e) {
      last = errorText(e);
      await opts.sleep(2 ** attempt);
      continue;
    }
    if (bytes !== null) {
      const p = stem + (EXT_BY_TYPE[ctype] ?? '.jpg');
      writeAtomically(p, bytes);
      return p;
    }
    last = `HTTP ${status}`;
    if (!RETRY_STATUSES.has(status)) break;
    await opts.sleep(2 ** (attempt + 1));
  }
  throw new Error(`could not download ${url}: ${last}`);
}
