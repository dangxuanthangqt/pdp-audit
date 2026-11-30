import { vi } from 'vitest';

export interface RecordedCall {
  method: string;
  url: string;
  body: unknown;
}

type Reply = { status?: number; body?: unknown } | Error;
type Handler = Reply | ((call: RecordedCall) => Reply);

/**
 * Stand-in for the mutation API. `routes` maps "METHOD /path" to a reply; an unlisted route answers 404 so a test notices a
 * call it did not expect. Every call is recorded with its parsed JSON body (FormData bodies are recorded as the form).
 */
export function mockFetch(routes: Record<string, Handler> = {}) {
  const calls: RecordedCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname + input.search : input.url;
    const method = init?.method ?? 'GET';
    const raw = init?.body;
    const body = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw;
    const call = { method, url, body };
    calls.push(call);
    const handler = routes[`${method} ${url.split('?')[0]}`];
    const reply: Reply = handler === undefined ? { status: 404, body: { error: `no mock for ${method} ${url}` } } : typeof handler === 'function' ? handler(call) : handler;
    if (reply instanceof Error) throw reply;
    return new Response(JSON.stringify(reply.body ?? { ok: true }), { status: reply.status ?? 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock, callsTo: (method: string, path: string) => calls.filter((c) => c.method === method && c.url.split('?')[0] === path) };
}
