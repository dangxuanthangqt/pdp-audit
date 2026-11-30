// User decision (group D follow-up): DNS rebinding is blocked for pages too. proxy.ts runs before every request and
// answers a plain 403 unless the Host header names a loopback host (127.0.0.1, localhost, [::1], any port); the same
// host parsing as the API guard (lib/http/loopback-host.ts).
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { isLoopbackHostHeader } from '@/lib/http/loopback-host';
import { proxy } from '@/proxy';

/** Next builds request.url from its own bind address, whatever Host the client sent. */
const req = (host: string | null, path = '/collections/holiday-card-packs') =>
  new NextRequest(`http://localhost:3000${path}`, { headers: host === null ? {} : { host } });

describe('proxy: Host check in front of every request', () => {
  it('lets the app on 127.0.0.1, localhost and [::1] (any port) through to the page', () => {
    for (const host of ['127.0.0.1:3000', '127.0.0.1', 'localhost:3971', 'LOCALHOST:3000', '[::1]:3000', '[::1]']) {
      expect([host, proxy(req(host))]).toEqual([host, undefined]);
    }
  });

  it('answers a plain-text 403 for any other Host, without rendering the page', async () => {
    for (const host of ['evil.example', 'evil.example:3000', '127.0.0.1@evil.example', '127.0.0.1:3000@evil.example', '127.0.0.1.evil.example', '', ' ']) {
      const res = proxy(req(host));
      expect([host, res?.status]).toEqual([host, 403]);
      expect(res!.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(await res!.text()).toBe('This app only answers on localhost.');
    }
    expect(proxy(req(null))?.status).toBe(403); // a request without Host never comes from a browser
    expect(proxy(req('evil.example', '/'))?.status).toBe(403);
    expect(proxy(req('evil.example', '/api/rules'))?.status).toBe(403);
  });

  it('the shared helper is the one the API guard uses', () => {
    expect(isLoopbackHostHeader('127.0.0.1:3000')).toBe(true);
    expect(isLoopbackHostHeader('127.0.0.1:3000@evil.example')).toBe(false);
    expect(isLoopbackHostHeader(null)).toBe(false);
  });
});
