// The local stand-in for every outside host the app talks to during E2E. One plain-http server answers as the storefront
// (LOVEPOP_BASE_URL) and as Constructor.io (CONSTRUCTOR_URL); one https server answers as the Shopify CDN for the image
// download (which accepts https only). Every request is logged. A path the stub does not know gets 404 and is flagged
// `known: false`; the spec fixture fails the test that caused it. Control endpoints (`/__stub/*`) let a spec switch the
// storefront to HTTP 429 and read the log.

import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

export interface StubRequest {
  seq: number;
  at: string;
  server: 'http' | 'https';
  method: string;
  path: string;
  status: number;
  known: boolean;
}

export interface StubMode {
  /** Storefront paths answer 429 (Retry-After: 1), as Cloudflare does during a block. */
  storefront429: boolean;
}

export interface NetworkStub {
  httpUrl: string;
  httpsUrl: string;
  requests: StubRequest[];
  close(): Promise<void>;
}

interface Answer {
  status: number;
  type?: string;
  body: string | Buffer;
  headers?: Record<string, string>;
  known: boolean;
}

/** A 1x1 PNG: the image check only stores the bytes and names the file by content type. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const STOREFRONT = /^\/(?:collections|products|pages|search)(?:[/.?]|$)|^\/[^/]*\.json(?:\?|$)/;
const notFound = (known = false): Answer => ({ status: 404, type: 'text/plain', body: 'not stubbed', known });
const json = (value: unknown): Answer => ({ status: 200, type: 'application/json', body: JSON.stringify(value), known: true });

/** Constructor browse for a fixture grid: `fixtures/constructor/<collection id>.json` = {"handles": [...]}, paged. */
function constructorBrowse(fixturesDir: string, url: URL): Answer {
  const cid = decodeURIComponent(url.pathname.slice('/browse/collection_id/'.length));
  const file = path.join(fixturesDir, 'constructor', `${cid}.json`);
  if (!/^[A-Za-z0-9_-]+$/.test(cid) || !fs.existsSync(file)) return notFound();
  const handles = (JSON.parse(fs.readFileSync(file, 'utf8')) as { handles: string[] }).handles;
  const size = Number(url.searchParams.get('num_results_per_page') ?? 100);
  const page = Number(url.searchParams.get('page') ?? 1);
  const slice = handles.slice((page - 1) * size, page * size);
  return json({ response: { total_num_results: handles.length, results: slice.map((h) => ({ data: { url: `/products/${h}` } })) } });
}

function answer(fixturesDir: string, mode: StubMode, server: 'http' | 'https', url: URL): Answer {
  if (server === 'https') return url.pathname.startsWith('/cdn/') ? { status: 200, type: 'image/png', body: PNG, known: true } : notFound();
  if (url.pathname.startsWith('/browse/collection_id/')) return constructorBrowse(fixturesDir, url);
  if (mode.storefront429 && STOREFRONT.test(url.pathname)) {
    return { status: 429, type: 'text/plain', body: 'Too Many Requests', headers: { 'retry-after': '1' }, known: true };
  }
  return notFound();
}

function control(req: http.IncomingMessage, res: http.ServerResponse, mode: StubMode, requests: StubRequest[]): void {
  const send = (value: unknown) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value));
  if (req.method === 'GET' && req.url === '/__stub/requests') return void send({ requests });
  if (req.method === 'POST' && req.url === '/__stub/mode') {
    let body = '';
    req.on('data', (c: Buffer) => (body += c.toString('utf8')));
    req.on('end', () => {
      Object.assign(mode, JSON.parse(body || '{}') as Partial<StubMode>);
      send({ mode });
    });
    return;
  }
  res.writeHead(404).end();
}

const listen = (server: http.Server, scheme: string): Promise<string> =>
  new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(`${scheme}://127.0.0.1:${(server.address() as AddressInfo).port}`));
  });

export async function startNetworkStub(opts: { fixturesDir: string; tls: { key: Buffer; cert: Buffer }; logFile: string }): Promise<NetworkStub> {
  const requests: StubRequest[] = [];
  const mode: StubMode = { storefront429: false };
  const handler = (server: 'http' | 'https') => (req: http.IncomingMessage, res: http.ServerResponse) => {
    if (server === 'http' && req.url?.startsWith('/__stub/')) return control(req, res, mode, requests);
    const url = new URL(req.url ?? '/', 'http://stub.invalid');
    const a = req.method === 'GET' ? answer(opts.fixturesDir, mode, server, url) : notFound();
    const entry: StubRequest = {
      seq: requests.length + 1, at: new Date().toISOString(), server, method: req.method ?? '?', path: `${url.pathname}${url.search}`,
      status: a.status, known: a.known,
    };
    requests.push(entry);
    fs.appendFileSync(opts.logFile, `${JSON.stringify(entry)}\n`);
    res.writeHead(a.status, { 'content-type': a.type ?? 'text/plain', ...a.headers }).end(a.body);
  };
  const plain = http.createServer(handler('http'));
  const secure = https.createServer({ key: opts.tls.key, cert: opts.tls.cert }, handler('https'));
  const [httpUrl, httpsUrl] = await Promise.all([listen(plain, 'http'), listen(secure, 'https')]);
  const closeOne = (s: http.Server) => new Promise<void>((resolve) => {
    s.closeAllConnections();
    s.close(() => resolve());
  });
  return { httpUrl, httpsUrl, requests, close: async () => void (await Promise.all([closeOne(plain), closeOne(secure)])) };
}
