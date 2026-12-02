// Reviewer W6: GET /api/jobs, GET /api/jobs/[id] and (rule editing plan, phase 02) GET /api/rules/export and
// GET /api/rules/schema answer only this machine. A foreign Host (DNS rebinding) is refused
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

async function expectGuarded(baseUrl: string, path: string): Promise<void> {
  const host = new URL(baseUrl).host;
  const own = await get(baseUrl, path, { host, origin: baseUrl });
  expect(own.status, `${path} from the app's own origin`).toBe(200);

  const rebound = await get(baseUrl, path, { host: 'evil.example' });
  expect(rebound, `${path} with Host: evil.example`).toEqual({ status: 403, body: 'This app only answers on localhost.' });

  const crossOrigin = await get(baseUrl, path, { host, origin: 'http://evil.example' });
  expect(crossOrigin.status, `${path} with a cross-site Origin`).toBe(403);
  expect(JSON.parse(crossOrigin.body)).toEqual({ error: 'Cross-site request refused.' });

  const otherPort = await get(baseUrl, path, { host, origin: 'http://127.0.0.1:1' });
  expect(otherPort.status, `${path} from another local port`).toBe(403);

  const crossSite = await get(baseUrl, path, { host, 'sec-fetch-site': 'cross-site' });
  expect(crossSite.status, `${path} labelled Sec-Fetch-Site: cross-site`).toBe(403);
}

test('GET /api/jobs and /api/jobs/[id] refuse a foreign Host and a cross-site request', async ({ run }) => {
  // A finished job written straight into the database: nothing for the worker to run (no network, no side effect).
  const id = withTestDb((db) => Number(db.prepare("INSERT INTO jobs (type, status, payload, created_by, created_at, finished_at, result) " +
    "VALUES ('holidays', 'done', '{}', 'e2e', '2026-12-01T09:00:00', '2026-12-01T09:00:01', '{\"message\": \"e2e\"}')").run().lastInsertRowid));
  for (const path of ['/api/jobs', `/api/jobs/${id}`]) await expectGuarded(run.baseUrl, path);
});

test('GET /api/rules/export and /api/rules/schema refuse a foreign Host and a cross-site request', async ({ run }) => {
  for (const path of ['/api/rules/export', '/api/rules/schema']) await expectGuarded(run.baseUrl, path);
});
