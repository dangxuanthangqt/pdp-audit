// The one parser of Host headers for the localhost-only guards: proxy.ts (every request, pages included) and
// lib/jobs/request-guards.ts (API routes, which also check Origin). No imports and only the URL global, so it is safe in
// any runtime the proxy may use.

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
/** host[:port] with nothing else (no userinfo, path or spaces); IPv6 in brackets. */
const HOST_HEADER = /^(?:\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i;

/** `host[:port]` lower-cased, or null when the value is not a plain host. */
export function normalHost(value: string): string | null {
  if (!HOST_HEADER.test(value)) return null;
  try {
    return new URL(`http://${value}`).host;
  } catch {
    return null;
  }
}

/** Whether a normalised `host[:port]` names this machine (127.0.0.1, localhost or [::1], any port). */
export const isLoopbackHost = (host: string): boolean => LOOPBACK.has(new URL(`http://${host}`).hostname);

/** Whether a Host header value names this machine; a missing or malformed one does not. */
export function isLoopbackHostHeader(value: string | null): boolean {
  const host = value === null ? null : normalHost(value.trim());
  return host !== null && isLoopbackHost(host);
}
