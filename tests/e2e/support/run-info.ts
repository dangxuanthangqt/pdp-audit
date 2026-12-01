// What the global setup hands to the specs: where this run's app, stub, database and AI queue live. The setup runs in
// the runner process and sets these variables before the test workers start, so every worker inherits them.

import path from 'node:path';

export const RUN_ENV = {
  baseUrl: 'E2E_BASE_URL',
  runDir: 'E2E_RUN_DIR',
  stubUrl: 'E2E_STUB_URL',
  cdnUrl: 'E2E_CDN_URL',
} as const;

/** Every browser request the spec fixture aborted (host, tolerated or not), one JSON line each, summed up at teardown. */
export const ABORTED_LOG = 'browser-aborted.jsonl';

export interface RunInfo {
  /** The app under test, e.g. http://127.0.0.1:53121 */
  baseUrl: string;
  /** Temp folder of this run: data dir, AI queue, logs, TLS files. Deleted at teardown unless E2E_KEEP_RUN_DIR=1. */
  runDir: string;
  /** PDP_DATA_DIR of the app and the worker. */
  dataDir: string;
  dbFile: string;
  /** PDP_AI_QUEUE_DIR of the app and the worker. */
  queueDir: string;
  /** Plain-http stub: storefront (LOVEPOP_BASE_URL), Constructor (CONSTRUCTOR_URL) and the control endpoints. */
  stubUrl: string;
  /** https stub standing in for cdn.shopify.com (PDP_IMAGE_HOSTS=127.0.0.1). */
  cdnUrl: string;
  /** Lines appended by egress-guard.mjs when a server process tried to reach a non-loopback host. */
  egressLog: string;
}

export const runPaths = (runDir: string) => ({
  dataDir: path.join(runDir, 'data'),
  dbFile: path.join(runDir, 'data', 'pdp-audit.db'),
  queueDir: path.join(runDir, 'ai-queue'),
  egressLog: path.join(runDir, 'egress-blocked.log'),
});

export function runInfo(): RunInfo {
  const read = (name: string): string => {
    const v = process.env[name];
    if (!v) throw new Error(`${name} is not set: the E2E specs run only through the Playwright global setup (npx playwright test).`);
    return v;
  };
  const runDir = read(RUN_ENV.runDir);
  return { ...runPaths(runDir), baseUrl: read(RUN_ENV.baseUrl), runDir, stubUrl: read(RUN_ENV.stubUrl), cdnUrl: read(RUN_ENV.cdnUrl) };
}
