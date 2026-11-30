// Guards of every API route. The app is bound to 127.0.0.1 with no login, so a request is accepted only when:
//   - its Host header names a loopback host (blocks DNS rebinding: a page on evil.example whose name now resolves to
//     127.0.0.1 still sends `Host: evil.example`). Next 16 builds `request.url` from its own bind address ("localhost"),
//     never from the Host the client sent, so request.url cannot be used for this;
//   - when the browser sends an Origin, that origin is this very host and port (blocks a cross-site form or fetch);
//   - the browser does not label it `Sec-Fetch-Site: cross-site` (covers requests that carry no Origin, e.g. <img>).
// The CLI and curl send no Origin and no Sec-Fetch-Site and pass. Bodies are read with a byte cap (readBodyText).

import { NextResponse } from 'next/server';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
/** host[:port] with nothing else (no userinfo, path or spaces); IPv6 in brackets. */
const HOST_HEADER = /^(?:\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i;

/** A JSON error body the pages read (`{ error }`, components/features/shared/api-client.ts). */
export const jsonError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, ...extra }, { status });

/** An HTTP answer raised from inside a handler (mapped to `{error}` by lib/views/api-boundary.ts and the job routes). */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'HttpError';
  }
}

/** `host[:port]` lower-cased, or null when the value is not a plain host. */
function normalHost(value: string): string | null {
  if (!HOST_HEADER.test(value)) return null;
  try {
    return new URL(`http://${value}`).host;
  } catch {
    return null;
  }
}

/**
 * The host the client asked for. A real HTTP/1.1 request always carries Host (browsers too); only a handler called
 * in-process (tests) has none, and then the request URL is all there is.
 */
function requestedHost(request: Request): string | null {
  const header = request.headers.get('host');
  return header === null ? new URL(request.url).host : normalHost(header.trim());
}

const hostnameOf = (host: string): string => new URL(`http://${host}`).hostname;

/** null when the request may proceed, else the 403 response. */
export function rejectCrossSite(request: Request): Response | null {
  const host = requestedHost(request);
  if (host === null || !LOOPBACK.has(hostnameOf(host))) return jsonError(403, 'This app only answers on localhost.');
  if (request.headers.get('sec-fetch-site') === 'cross-site') return jsonError(403, 'Cross-site request refused.');
  const origin = request.headers.get('origin');
  if (origin === null) return null;
  let originHost: string | null = null;
  try {
    const u = new URL(origin);
    originHost = u.protocol === 'http:' || u.protocol === 'https:' ? u.host : null;
  } catch {
    originHost = null; // "null" (sandboxed frame, opaque origin) or garbage
  }
  return originHost === host ? null : jsonError(403, 'Cross-site request refused.');
}

/** The content type is JSON (a cross-site HTML form cannot send it). */
export const isJsonRequest = (request: Request): boolean =>
  (request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json');

/**
 * The request body as text, at most `maxBytes` bytes. A declared Content-Length over the limit is refused before
 * anything is read; a body without one is read chunk by chunk and dropped as soon as it passes the limit.
 * Throws HttpError 413 (too large) or 400 (unreadable).
 */
export async function readBodyText(request: Request, maxBytes: number): Promise<string> {
  const tooLarge = () => new HttpError(413, 'Request body too large.');
  const declared = request.headers.get('content-length');
  if (declared !== null && declared.trim() !== '' && !(Number(declared) <= maxBytes)) throw tooLarge();
  if (!request.body) return '';
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw tooLarge();
      }
      parts.push(value);
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'The request body could not be read.');
  }
  return new TextDecoder().decode(Buffer.concat(parts));
}
