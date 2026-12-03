// Names and paths shared by the real-data setup files. The real suite reuses the offline helpers of tests/e2e/support
// (runInfo, test-database, read-models, ...) as they are, so it sets the same RUN_ENV variables; the two stub URLs have
// no meaning here and carry a placeholder that no spec may use.

import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

export const PROJECT_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

export const REAL_ENV = {
  sourceDb: 'E2E_REAL_SOURCE_DB',
  collections: 'E2E_REAL_COLLECTIONS',
  strict: 'E2E_REAL_STRICT',
  allowedHosts: 'E2E_REAL_ALLOWED_HOSTS',
  distDir: 'PDP_NEXT_DIST_DIR',
  maxProducts: 'E2E_REAL_MAX_PRODUCTS',
  targets: 'E2E_REAL_TARGETS',
  preflightUrl: 'E2E_REAL_PREFLIGHT_URL',
} as const;

/** Value of E2E_STUB_URL / E2E_CDN_URL: runInfo() needs them non-empty, a real run has no stub. */
export const NO_STUB = 'disabled:real-e2e';
/** Build output of this suite, next to .next (which the user's own app serves). */
export const REAL_DIST_DIR = '.next-e2e-real';
/** Hosts the app and the worker may reach in a real run (besides this machine). */
export const DEFAULT_ALLOWED_HOSTS = ['www.lovepop.com', 'lovepop.com', 'ac.cnstrc.com', 'cdn.shopify.com'];
export const REAL_BASE_URL = 'https://www.lovepop.com';
export const REAL_CONSTRUCTOR_URL = 'https://ac.cnstrc.com';

export const realRunPaths = (runDir: string) => ({
  dataDir: path.join(runDir, 'data'),
  dbFile: path.join(runDir, 'data', 'pdp-audit.db'),
  queueDir: path.join(runDir, 'ai-queue'),
  snapshotDir: path.join(runDir, 'snapshot'),
  egressLog: path.join(runDir, 'egress-blocked.log'),
  blockedFile: path.join(runDir, 'storefront-blocked.json'),
});

/** `.env.local` of the project as plain values (not loaded into process.env: the run sets its own environment). */
export function readLocalEnv(): Record<string, string> {
  const file = path.join(PROJECT_ROOT, '.env.local');
  if (!fs.existsSync(file)) return {};
  return parseEnv(fs.readFileSync(file, 'utf8')) as Record<string, string>;
}
