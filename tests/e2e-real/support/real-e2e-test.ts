// The `test` every real-data spec imports (like tests/e2e/support/e2e-test.ts, without the stub):
//  - run, targets: this run's app/database paths and the 1-2 collections it scans.
//  - networkGate (automatic): a test tagged @network is skipped (failed with E2E_REAL_STRICT=1) once lovepop.com blocked us.
//  - networkGuard (automatic): the browser may reach this machine, lovepop.com, the Shopify CDN and Google Fonts only;
//    any other host aborts the request and fails the test. A server-side connection refused by the egress guard fails it too.

import fs from 'node:fs';
import { test as base, expect } from '@playwright/test';
import { blockedReason, isStrict } from './rate-limit-breaker';
import { REAL_ENV } from './real-run-paths';
import { readTargets, type TargetCollection } from './real-target-collections';
import { runInfo, type RunInfo } from '../../e2e/support/run-info';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
const ALLOWED = new Set([
  'www.lovepop.com', 'lovepop.com', 'cdn.shopify.com', 'fonts.googleapis.com', 'fonts.gstatic.com',
  ...(process.env[REAL_ENV.allowedHosts] ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean),
]);

const egressLines = (file: string): string[] => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);

// The fixture callback is named `provide`, not Playwright's usual `use`: eslint's React rules read `use(...)` as a hook.
export const test = base.extend<{ run: RunInfo; targets: TargetCollection[]; networkGate: void; networkGuard: void; vietnameseUi: void }>({
  baseURL: async ({}, provide) => provide(runInfo().baseUrl),
  run: async ({}, provide) => provide(runInfo()),
  // The app's default language is English; the specs assert the Vietnamese text, so every test starts with the `vi` cookie.
  vietnameseUi: [
    async ({ context, run }, provide) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: 'vi', url: run.baseUrl }]);
      await provide();
    },
    { auto: true },
  ],
  targets: async ({}, provide) => provide(readTargets()),
  networkGate: [
    async ({ run }, provide, testInfo) => {
      const reason = testInfo.tags.includes('@network') ? blockedReason(run.runDir) : null;
      if (reason) {
        if (isStrict()) throw new Error(`lovepop.com blocked us: ${reason}`);
        testInfo.skip(true, `lovepop.com blocked us: ${reason}`);
      }
      await provide();
    },
    { auto: true },
  ],
  networkGuard: [
    async ({ context, run }, provide) => {
      const blocked: string[] = [];
      await context.route(() => true, async (route) => {
        const url = new URL(route.request().url());
        if (url.protocol === 'data:' || url.protocol === 'blob:' || LOOPBACK.has(url.hostname) || ALLOWED.has(url.hostname)) return route.fallback();
        blocked.push(`${route.request().method()} ${url.href}`);
        return route.abort('blockedbyclient');
      });
      const egressBefore = egressLines(run.egressLog).length;
      await provide();
      expect(blocked, 'browser requests to hosts outside the allowlist').toEqual([]);
      expect(egressLines(run.egressLog).slice(egressBefore), 'server-side connections refused by the egress guard').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
