import { defineConfig, devices } from '@playwright/test';

// E2E on REAL data, run by hand only (npm run test:e2e:real). Never part of CI or of `npm run test:e2e`.
//
// What is real: a read-only snapshot of the live database (data/pdp-audit.db) copied into a temp folder, and scans that
// go to the real lovepop.com / Constructor.io / Shopify CDN (read-only, 1-2 small collections, the app's own request pace).
// The live database and the app on port 3000 are never touched; the build goes to .next-e2e-real.
//
//   npm run test:e2e:real
//
// E2E_REAL_SOURCE_DB       live database to copy (default: <PDP_DATA_DIR of .env.local, else ./data>/pdp-audit.db)
// E2E_REAL_COLLECTIONS     comma list of collection handles to scan (default: the 2 smallest with products)
// E2E_REAL_STRICT=1        a 429 / Cloudflare block fails the run (default: skip with the reason)
// E2E_SKIP_BUILD=1         reuse the current .next-e2e-real build
// E2E_KEEP_RUN_DIR=1       keep the temp run dir (logs, database copy)
// One worker, files in order (NN-*.spec.ts): every spec shares one app and one database copy.
export default defineConfig({
  testDir: 'tests/e2e-real',
  globalSetup: './tests/e2e-real/support/real-global-setup.ts',
  outputDir: 'test-results-real',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-real' }]],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, locale: 'vi-VN', trace: 'retain-on-failure' },
});
