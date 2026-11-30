// httpx.MockTransport / httpx.Response for the ported tests: a FetchLike handler (lib/domain/injectables.ts)
// answers every request the code under test makes, so no test touches the network.

import type { FetchLike } from '@/lib/domain/injectables';

/** `httpx.Response(status, json=...)`. */
export const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** `httpx.Response(status, text=...)`. */
export const textResponse = (text: string, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(text, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });

/** `httpx.Response(status)` with an empty body; `content` for bytes. */
export const statusResponse = (status: number, headers: Record<string, string> = {}, content?: Uint8Array): Response =>
  new Response(content ? Buffer.from(content) : null, { status, headers });

/** `httpx.MockTransport(handler)`: the handler sees a parsed URL like `req.url.path`, `req.url.params`. */
export function mockTransport(handler: (req: Request, url: URL) => Response | Promise<Response>): FetchLike {
  return (req) => handler(req, new URL(req.url));
}

/** A response sequence (`iter([...])` + `next(responses)`); fails loudly when the code asks for one more. */
export function responses(...list: (() => Response)[]): FetchLike {
  let i = 0;
  return () => {
    const make = list[i++];
    if (!make) throw new Error(`unexpected request #${i}`);
    return make();
  };
}

/** test_storefront FakeClock: `sleep` advances `now` and records every wait. */
export class FakeClock {
  t = 0;
  readonly sleeps: number[] = [];
  readonly sleep = (s: number): void => {
    this.sleeps.push(s);
    this.t += s;
  };
  readonly now = (): number => this.t;
}

/** `sleep=lambda s: None`. */
export const noSleep = (): void => undefined;
