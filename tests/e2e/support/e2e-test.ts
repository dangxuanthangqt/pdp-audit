// The `test` every spec imports: baseURL of this run, plus an automatic network guard around each test.
//
// Browser: every request to a host other than 127.0.0.1 is aborted. Product images (cdn.shopify.com, shown as <img> or
// through /_next/image, whose server side would fetch the CDN) and Google Fonts are aborted silently and only listed in
// the report; any other outside host (lovepop.com above all) fails the test.
// Server: the stub must not have seen an unknown path, and the egress guard of the app and worker must have refused
// nothing, during the test; either fails it.

import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Request } from '@playwright/test';
import { ABORTED_LOG, runInfo, type RunInfo } from './run-info';
import { stubRequests, type StubRequest } from './stub-control';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
/** Outside hosts the pages reference by design: aborted, not an app request to lovepop.com. */
const TOLERATED = new Set(['cdn.shopify.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);

const egressLines = (file: string): string[] => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);

/** The outside URL a request would reach: its own, or the `url` a /_next/image request asks the server to fetch. */
function outsideUrl(request: Request): URL | null {
  const u = new URL(request.url());
  if (u.protocol === 'data:' || u.protocol === 'blob:') return null;
  if (!LOOPBACK.has(u.hostname)) return u;
  const proxied = u.pathname === '/_next/image' ? u.searchParams.get('url') : null;
  if (!proxied || proxied.startsWith('/')) return null;
  const target = new URL(proxied);
  return LOOPBACK.has(target.hostname) ? null : target;
}

// The fixture callback is named `provide`, not Playwright's usual `use`: eslint's React rules read `use(...)` as a hook.
export const test = base.extend<{ run: RunInfo; networkGuard: void; vietnameseUi: void }>({
  baseURL: async ({}, provide) => provide(runInfo().baseUrl),
  run: async ({}, provide) => provide(runInfo()),
  // The app's default language is English; the specs assert the Vietnamese text, so every test starts with the `vi` cookie.
  // A spec that wants English adds its own `en` cookie afterwards (same name and url: it replaces this one).
  vietnameseUi: [
    async ({ context, run }, provide) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'vi', url: run.baseUrl }]);
      await provide();
    },
    { auto: true },
  ],
  networkGuard: [
    async ({ context, run }, provide, testInfo) => {
      const blocked: string[] = [];
      const tolerated = new Set<string>();
      await context.route(() => true, async (route) => {
        const outside = outsideUrl(route.request());
        if (!outside) return route.fallback();
        const ok = TOLERATED.has(outside.hostname);
        if (ok) tolerated.add(outside.hostname);
        else blocked.push(`${route.request().method()} ${outside.href}`);
        fs.appendFileSync(path.join(run.runDir, ABORTED_LOG), `${JSON.stringify({ host: outside.hostname, tolerated: ok })}\n`);
        return route.abort('blockedbyclient');
      });
      const stubBefore = (await stubRequests(run)).length;
      const egressBefore = egressLines(run.egressLog).length;

      await provide();

      const unknown = (await stubRequests(run)).slice(stubBefore).filter((r: StubRequest) => !r.known);
      const egress = egressLines(run.egressLog).slice(egressBefore);
      if (tolerated.size) await testInfo.attach('aborted-outside-hosts', { body: [...tolerated].join('\n'), contentType: 'text/plain' });
      expect(blocked, 'browser requests to outside hosts (lovepop.com or unexpected)').toEqual([]);
      expect(unknown.map((r) => `${r.server} ${r.method} ${r.path}`), 'requests the stub does not serve').toEqual([]);
      expect(egress, 'server-side connections refused by the egress guard').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
