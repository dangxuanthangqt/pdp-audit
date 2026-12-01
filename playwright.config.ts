import { defineConfig, devices } from '@playwright/test';

// E2E of the main daily flows on a migrated COPY of the golden Python database, fully offline:
//
//   E2E_PYTHON_DB=/path/to/audit-golden-snapshot.db npx playwright test      (npm run test:e2e)
//
// E2E_PYTHON_DB (or PARITY_PYTHON_DB) is the snapshot of tests/fixtures/golden/MANIFEST.json (sha256 checked; only read).
// E2E_SKIP_BUILD=1 reuses the current `.next` build; E2E_KEEP_RUN_DIR=1 keeps the temp run dir (logs, database, stub log).
// No `webServer`: Playwright starts it before the global setup, and the app needs the seeded temp database and the stub
// URLs at start, so tests/e2e/support/global-setup.ts builds and starts the app, the worker and the stub itself.
// One worker, files in order: every spec shares one app and one database. Needs `openssl` on PATH (https CDN stub).
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/support/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, locale: 'vi-VN', trace: 'retain-on-failure' },
});
