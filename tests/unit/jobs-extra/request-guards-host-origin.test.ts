// The localhost + same-origin guard of every API route (lib/jobs/request-guards.ts). Next 16 builds `request.url` from
// its own bind address (always "localhost"), so the guard must read the Host header: a request to 127.0.0.1 from the
// app's own page is accepted, a DNS-rebinding request (Host: evil.example) is refused even when request.url says
// localhost, and a browser cross-site request is refused by Origin or Sec-Fetch-Site.
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as jobGet } from '@/app/api/jobs/[id]/route';
import { GET as jobsList, POST as jobsPost } from '@/app/api/jobs/route';
import { GET as collectionsList } from '@/app/api/collections/route';
import { GET as exportGet } from '@/app/api/export/route';
import { GET as health } from '@/app/api/health/route';
import { GET as rulesGet } from '@/app/api/rules/route';
import { readBodyText, rejectCrossSite } from '@/lib/jobs/request-guards';
import { tmpPathFixture } from '../../helpers/memory-db';

process.env.PDP_HOLIDAYS_OFFLINE = '1';
const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());

/** What Next 16 hands a route handler: request.url on "localhost" whatever the client asked for. */
const NEXT_URL = 'http://localhost:3000';
const req = (path: string, headers: Record<string, string>, init: RequestInit = {}) => new Request(`${NEXT_URL}${path}`, { ...init, headers });
const verdict = (headers: Record<string, string>) => rejectCrossSite(req('/api/x', headers))?.status ?? 'ok';
const params = (p: Record<string, string> = {}) => ({ params: Promise.resolve(p) });

describe('rejectCrossSite reads the Host header, not request.url', () => {
  it('accepts the app on 127.0.0.1, localhost and [::1], with or without its own Origin', () => {
    expect(verdict({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' })).toBe('ok');
    expect(verdict({ host: '127.0.0.1:3000' })).toBe('ok'); // curl / the CLI: no Origin
    expect(verdict({ host: 'localhost:3000', origin: 'http://localhost:3000' })).toBe('ok');
    expect(verdict({ host: '[::1]:3000', origin: 'http://[::1]:3000' })).toBe('ok');
    expect(verdict({ host: 'LOCALHOST:3000', origin: 'http://localhost:3000' })).toBe('ok');
    expect(verdict({ host: '127.0.0.1:3000', 'sec-fetch-site': 'same-origin' })).toBe('ok');
    expect(verdict({ host: '127.0.0.1:3000', 'sec-fetch-site': 'none' })).toBe('ok'); // typed in the address bar
  });

  it('refuses DNS rebinding: a non-loopback Host although request.url says localhost', () => {
    expect(verdict({ host: 'evil.example:3000' })).toBe(403);
    expect(verdict({ host: 'evil.example:3000', origin: 'http://evil.example:3000' })).toBe(403);
    expect(verdict({ host: '127.0.0.1:3000@evil.example' })).toBe(403);
    expect(verdict({ host: '127.0.0.1.evil.example' })).toBe(403);
    expect(verdict({ host: '' })).toBe(403);
  });

  it('refuses a cross-site browser request: foreign Origin, another port, "null", Sec-Fetch-Site cross-site', () => {
    expect(verdict({ host: '127.0.0.1:3000', origin: 'https://evil.example' })).toBe(403);
    expect(verdict({ host: '127.0.0.1:3000', origin: 'http://localhost:3000' })).toBe(403); // another origin
    expect(verdict({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:4000' })).toBe(403); // another local app
    expect(verdict({ host: '127.0.0.1:3000', origin: 'null' })).toBe(403);
    expect(verdict({ host: '127.0.0.1:3000', 'sec-fetch-site': 'cross-site' })).toBe(403);
  });

  it('without a Host header (a handler called in-process) falls back to the request URL', () => {
    expect(rejectCrossSite(new Request('http://127.0.0.1:3000/api/x'))).toBeNull();
    expect(rejectCrossSite(new Request('http://attacker.example:3000/api/x'))?.status).toBe(403);
  });
});

describe('every API route applies the guard (GET included)', () => {
  const evil = { host: 'evil.example:3000' };
  const local = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' };

  it('GET export, rules, collections, jobs, a job and health refuse an evil Host', async () => {
    expect((await exportGet(req('/api/export', evil), params())).status).toBe(403);
    expect((await rulesGet(req('/api/rules', evil), params())).status).toBe(403);
    expect((await collectionsList(req('/api/collections', evil), params())).status).toBe(403);
    expect((await jobsList(req('/api/jobs', evil))).status).toBe(403);
    expect((await jobGet(req('/api/jobs/1', evil), { params: Promise.resolve({ id: '1' }) })).status).toBe(403);
    expect((await health(req('/api/health', evil))).status).toBe(403);
  });

  it('the same reads and a job POST succeed for the app on 127.0.0.1 (request.url still localhost)', async () => {
    expect((await rulesGet(req('/api/rules', local), params())).status).toBe(200);
    expect((await collectionsList(req('/api/collections', local), params())).status).toBe(200);
    expect((await jobsList(req('/api/jobs', local))).status).toBe(200);
    expect((await health(req('/api/health', local))).status).toBe(200);
    const posted = await jobsPost(req('/api/jobs', { ...local, 'content-type': 'application/json' }, { method: 'POST', body: '{"type":"holidays"}' }));
    expect(posted.status).toBe(202);
    expect((await jobGet(req('/api/jobs/1', local), { params: Promise.resolve({ id: '1' }) })).status).toBe(200);
  });
});

describe('request bodies (W6)', () => {
  const local = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' };
  /** A body that fails the test if anyone reads it. */
  const untouchable = () => new ReadableStream({ pull() { throw new Error('the body was read'); } });

  it('POST /api/jobs requires application/json (a cross-site form cannot send it)', async () => {
    const form = await jobsPost(req('/api/jobs', { ...local, 'content-type': 'application/x-www-form-urlencoded' }, { method: 'POST', body: 'type=holidays' }));
    expect(form.status).toBe(415);
    const plain = await jobsPost(req('/api/jobs', { ...local, 'content-type': 'text/plain' }, { method: 'POST', body: '{"type":"holidays"}' }));
    expect(plain.status).toBe(415);
  });

  it('refuses a declared Content-Length over the limit before reading the body', async () => {
    const big = { ...local, 'content-type': 'application/json', 'content-length': String(10 * 1024 * 1024) };
    const res = await jobsPost(req('/api/jobs', big, { method: 'POST', body: untouchable(), duplex: 'half' } as RequestInit));
    expect(res.status).toBe(413);
    await expect(readBodyText(req('/x', big, { method: 'POST', body: untouchable(), duplex: 'half' } as RequestInit), 1024)).rejects.toMatchObject({ status: 413 });
  });

  it('stops reading a body without Content-Length once it passes the limit; counts bytes, not characters', async () => {
    const chunks = (n: number) => new ReadableStream({ start(c) { for (let i = 0; i < n; i++) c.enqueue(new TextEncoder().encode('x'.repeat(1024))); c.close(); } });
    const stream = req('/x', { 'content-type': 'application/json' }, { method: 'POST', body: chunks(64), duplex: 'half' } as RequestInit);
    await expect(readBodyText(stream, 16 * 1024)).rejects.toMatchObject({ status: 413 });
    await expect(readBodyText(req('/x', {}, { method: 'POST', body: 'é'.repeat(600) }), 1000)).rejects.toMatchObject({ status: 413 }); // 1200 bytes
    expect(await readBodyText(req('/x', {}, { method: 'POST', body: 'é'.repeat(400) }), 1000)).toBe('é'.repeat(400));
  });
});
