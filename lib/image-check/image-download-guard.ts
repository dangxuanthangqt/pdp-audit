// What the image download refuses (new, not in Python): anything but https from an allowed host, and images over the
// size cap. A refusal is not retried; the caller reports it like any other download error.

/** Hosts the images may come from; override with PDP_IMAGE_HOSTS (comma list). */
export const DEFAULT_IMAGE_HOSTS = ['cdn.shopify.com'] as const;
/** Largest image kept (bytes). The resized (600 px) CDN images are a few hundred KB. */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** The URL, host or size was refused: do not retry. */
export class ImageRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageRefused';
  }
}

export function allowedImageHosts(env: Readonly<Record<string, string | undefined>> = process.env): string[] {
  const listed = (env.PDP_IMAGE_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  return listed.length > 0 ? listed : [...DEFAULT_IMAGE_HOSTS];
}

/** Throws ImageRefused unless `url` is https and its host is allowed. */
export function assertImageUrlAllowed(url: string, hosts: readonly string[] = allowedImageHosts()): void {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new ImageRefused('refused (not a valid URL)');
  }
  if (u.protocol !== 'https:') throw new ImageRefused(`refused (not https: ${u.protocol.replace(':', '')})`);
  if (!hosts.includes(u.hostname.toLowerCase())) throw new ImageRefused(`refused (host not allowed: ${u.hostname})`);
}

/** The body of a 200 response, at most `cap` bytes: `content-length` is checked first, then the bytes while streaming. */
export async function readCappedBody(r: Response, cap: number = MAX_IMAGE_BYTES): Promise<Buffer> {
  const tooBig = () => new ImageRefused(`refused (image larger than ${cap} bytes)`);
  if (Number(r.headers.get('content-length') ?? 0) > cap) {
    await r.body?.cancel().catch(() => undefined);
    throw tooBig();
  }
  if (!r.body) return Buffer.alloc(0);
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel().catch(() => undefined);
      throw tooBig();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
