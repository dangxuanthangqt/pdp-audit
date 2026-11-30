// Guards of the job / source route handlers. The app is bound to 127.0.0.1 with no login, so a request is accepted
// only when it targets a loopback host (blocks DNS rebinding) and, when the browser sends an Origin, comes from the
// app's own origin (blocks a cross-site form or fetch). The CLI and curl send no Origin and pass.

import { NextResponse } from 'next/server';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

/** A JSON error body the pages read (`{ error }`, components/features/shared/api-client.ts). */
export const jsonError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, ...extra }, { status });

/** null when the request may proceed, else the 403 response. */
export function rejectCrossSite(request: Request): Response | null {
  const url = new URL(request.url);
  if (!LOOPBACK.has(url.hostname)) return jsonError(403, 'This app only answers on localhost.');
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== url.origin) return jsonError(403, 'Cross-site request refused.');
  return null;
}
