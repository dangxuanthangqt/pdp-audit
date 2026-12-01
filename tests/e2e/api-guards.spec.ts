// Reviewer W6: GET /api/jobs and GET /api/jobs/[id] answer only this machine. A foreign Host (DNS rebinding) is refused
// before any route runs (proxy.ts); a cross-site Origin or `Sec-Fetch-Site: cross-site` is refused by the route guard.
// Sent from the spec process with Node's http client, which, unlike a browser, lets the test set Host itself.

import http from 'node:http';
import { expect, test } from './support/e2e-test';
import { withTestDb } from './support/test-database';

interface Answer { status: number; body: string }

function get(baseUrl: string, path: string, headers: Record<string, string>): Promise<Answer> {
  const url = new URL(path, baseUrl);
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      let body = '';
      res.on('data', (c: Buffer) => (body += c.toString('utf8')));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
  });
}

test('GET /api/jobs and /api/jobs/[id] refuse a foreign Host and a cross-site request', async ({ run }) => {
  const host = new URL(run.baseUrl).host;
  // A finished job written straight into the database: nothing for the worker to run (no network, no side effect).
  const id = withTestDb((db) => Number(db.prepare("INSERT INTO jobs (type, status, payload, created_by, created_at, finished_at, result) " +
    "VALUES ('holidays', 'done', '{}', 'e2e', '2026-12-01T09:00:00', '2026-12-01T09:00:01', '{\"message\": \"e2e\"}')").run().lastInsertRowid));

  for (const path of ['/api/jobs', `/api/jobs/${id}`]) {
    const own = await get(run.baseUrl, path, { host, origin: run.baseUrl });
    expect(own.status, `${path} from the app's own origin`).toBe(200);

    const rebound = await get(run.baseUrl, path, { host: 'evil.example' });
    expect(rebound, `${path} with Host: evil.example`).toEqual({ status: 403, body: 'This app only answers on localhost.' });

    const crossOrigin = await get(run.baseUrl, path, { host, origin: 'http://evil.example' });
    expect(crossOrigin.status, `${path} with a cross-site Origin`).toBe(403);
    expect(JSON.parse(crossOrigin.body)).toEqual({ error: 'Cross-site request refused.' });

    const otherPort = await get(run.baseUrl, path, { host, origin: 'http://127.0.0.1:1' });
    expect(otherPort.status, `${path} from another local port`).toBe(403);

    const crossSite = await get(run.baseUrl, path, { host, 'sec-fetch-site': 'cross-site' });
    expect(crossSite.status, `${path} labelled Sec-Fetch-Site: cross-site`).toBe(403);
  }
});
