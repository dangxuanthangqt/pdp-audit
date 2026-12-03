// Playwright global setup of the real-data suite (playwright.real.config.ts). In order: safety guard, snapshot of the live
// database into a temp run dir, build into .next-e2e-real, start the app (free port, never the user's 3000) and the
// worker with the real-site environment, then hand the run info to the specs. The returned function is the teardown;
// the temp run dir is deleted at the teardown AND when any setup step fails (E2E_KEEP_RUN_DIR=1 keeps it).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildApp, startApp } from '../../e2e/support/app-under-test-processes';
import { RUN_ENV } from '../../e2e/support/run-info';
import { assertSafeToRun } from './live-data-safety-guard';
import { cloudflareHeader, realAppEnvironment } from './real-app-environment';
import { isStrict, markBlocked } from './rate-limit-breaker';
import { snapshotLiveDatabase } from './real-database-snapshot';
import { NO_STUB, REAL_ENV, realRunPaths } from './real-run-paths';
import { liveSizeProbe } from './live-collection-size';
import { preflightHandle, selectTargetCollections } from './real-target-collections';
import { preflightStorefront } from './storefront-preflight';

function removeRunDir(runDir: string): void {
  if (process.env.E2E_KEEP_RUN_DIR === '1') console.log(`[e2e-real] run dir kept: ${runDir}`);
  else fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows frees files late
}

export default async function realGlobalSetup(): Promise<() => Promise<void>> {
  const started = Date.now();
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-e2e-real-'));
  try {
    const source = assertSafeToRun(runDir);
    const snap = snapshotLiveDatabase(source, runDir);
    console.log(
      `[e2e-real] database copy ${(snap.bytes / 1e6).toFixed(0)} MB, ${snap.productTypes} product types; ` +
      `worker lock cleared: ${snap.clearedLock}; queued/running jobs cancelled in the copy: ${snap.cancelledJobs}`,
    );
    // The preflight needs one collection page: any stored on-site handle will do; the real choice follows it.
    const header = cloudflareHeader();
    const pre = await preflightStorefront(preflightHandle(snap.dbFile), header);
    if (!pre.ok) {
      if (isStrict()) throw new Error(`storefront preflight failed: ${pre.reason} (${REAL_ENV.strict}=1)`);
      markBlocked(runDir, pre.reason, pre.status);
    }
    const targets = await selectTargetCollections(snap.dbFile, pre.ok ? liveSizeProbe(header) : async () => null);
    console.log(
      `[e2e-real] collections: ${targets.map((t) => `${t.handle} (${t.productCount})`).join(', ')}; ` +
      `storefront ${pre.ok ? 'ok' : `BLOCKED, @network specs will be skipped: ${pre.reason}`}`,
    );
    const env = realAppEnvironment(runDir);
    if (process.env.E2E_SKIP_BUILD !== '1') buildApp(env, runDir);
    const app = await startApp(env, runDir, realRunPaths(runDir).dbFile);
    Object.assign(process.env, {
      [RUN_ENV.baseUrl]: app.baseUrl, [RUN_ENV.runDir]: runDir, [RUN_ENV.stubUrl]: NO_STUB, [RUN_ENV.cdnUrl]: NO_STUB,
      [REAL_ENV.targets]: JSON.stringify(targets),
    });
    console.log(`[e2e-real] app ${app.baseUrl}, run dir ${runDir} (ready in ${Math.round((Date.now() - started) / 1000)} s)`);
    return async () => {
      await app.stop();
      removeRunDir(runDir);
    };
  } catch (e) {
    removeRunDir(runDir);
    throw e;
  }
}
