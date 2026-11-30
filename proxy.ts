// Next 16 proxy (the former middleware): runs before EVERY request, pages and API alike. The app has no login and is
// bound to 127.0.0.1, so it only answers requests whose Host header names this machine (127.0.0.1, localhost, [::1],
// any port). That blocks DNS rebinding: a page on evil.example whose name now resolves to 127.0.0.1 still sends
// `Host: evil.example`, gets a plain 403 and never sees a rendered page or its data. A request without Host (no browser
// sends one) is refused too.
// No matcher, so nothing is excluded, not even _next/static: the check is one header lookup, and one rule for every
// path leaves nothing to keep in sync. API routes check Host again, plus Origin (lib/jobs/request-guards.ts).

import type { NextRequest } from 'next/server';
import { isLoopbackHostHeader } from '@/lib/http/loopback-host';

const REFUSED = 'This app only answers on localhost.';

/** undefined: carry on to the page or route; else the plain 403 sent instead. */
export function proxy(request: NextRequest): Response | undefined {
  if (isLoopbackHostHeader(request.headers.get('host'))) return undefined;
  return new Response(REFUSED, { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
