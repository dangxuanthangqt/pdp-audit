// Playwright global setup of the real-data suite (playwright.real.config.ts). In order: safety guard, snapshot of the live
// database into a temp run dir, build into .next-e2e-real, start the app (free port, never the user's 3000) and the
// worker with the real-site environment, then hand the run info to the specs. The returned function is the teardown;
// the temp run dir is deleted at the teardown AND when any setup step fails (E2E_KEEP_RUN_DIR=1 keeps it). Before anything
// touches the site, a canary proves the egress guard is loaded in the processes of the run.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildApp, startApp } from '../../e2e/support/app-under-test-processes';
import { RUN_ENV } from '../../e2e/support/run-info';
import { assertEgressGuardIsActive } from './egress-guard-canary';
import { assertSafeToRun } from './live-data-safety-guard';
import { cloudflareHeader, realAppEnvironment } from './real-app-environment';
import { isStrict, markBlocked, readBlock } from './rate-limit-breaker';
import { snapshotLiveDatabase } from './real-database-snapshot';
import { NO_STUB, REAL_ENV, realRunPaths } from './real-run-paths';
import { liveSizeProbe } from './live-collection-size';
import { preflightHandle, selectTargetCollections } from './real-target-collections';
import { fetchFailureCode, preflightStorefront } from './storefront-preflight';

function removeRunDir(runDir: string): void {
  if (process.env.E2E_KEEP_RUN_DIR === '1') {
    console.log(`[e2e-real] run dir kept: ${runDir}`);
    return;
  }
  try {
    fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows frees files late
  } catch (e) {
    // The folder holds a private copy of the database: say where it is, and never let this hide the error that led here.
    console.error(`[e2e-real] could not delete ${runDir} (${fetchFailureCode(e)}); delete it by hand`);
  }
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
    const env = realAppEnvironment(runDir);
    assertEgressGuardIsActive(env, realRunPaths(runDir).egressLog);
    // The site is blocking us: strict runs stop here, the others skip every @network spec (and the probe asks nothing more).
    const blocked = (reason: string, status: number | null): void => {
      if (isStrict()) throw new Error(`storefront blocked: ${reason} (${REAL_ENV.strict}=1)`);
      markBlocked(runDir, reason, status);
    };
    // The preflight needs one collection page: any stored on-site handle will do; the real choice follows it.
    const header = cloudflareHeader();
    const pre = await preflightStorefront(preflightHandle(snap.dbFile), header);
    if (!pre.ok) blocked(pre.reason, pre.status);
    const targets = await selectTargetCollections(snap.dbFile, pre.ok ? liveSizeProbe(header, blocked) : async () => null);
    const block = readBlock(runDir);
    console.log(
      `[e2e-real] collections: ${targets.map((t) => `${t.handle} (${t.productCount})`).join(', ')}; ` +
      `storefront ${block ? `BLOCKED, @network specs will be skipped: ${block.reason}` : 'ok'}`,
    );
    if (process.env.E2E_SKIP_BUILD !== '1') buildApp(env, runDir);
    const app = await startApp(env, runDir, realRunPaths(runDir).dbFile);
    // The specs run in other processes that inherit this environment: pinned to the copy, so nothing there can fall back to
    // <cwd>/data, which is the live database when the run starts from the main checkout.
    Object.assign(process.env, {
      PDP_DATA_DIR: env.PDP_DATA_DIR, PDP_AI_QUEUE_DIR: env.PDP_AI_QUEUE_DIR,
      [RUN_ENV.baseUrl]: app.baseUrl, [RUN_ENV.runDir]: runDir, [RUN_ENV.stubUrl]: NO_STUB, [RUN_ENV.cdnUrl]: NO_STUB,
      [REAL_ENV.targets]: JSON.stringify(targets),
    });
    console.log(`[e2e-real] app ${app.baseUrl}, run dir ${runDir} (ready in ${Math.round((Date.now() - started) / 1000)} s)`);
    return async () => {
      try {
        await app.stop();
      } finally {
        removeRunDir(runDir);
      }
    };
  } catch (e) {
    removeRunDir(runDir);
    throw e;
  }
}
