// Playwright global setup. Playwright starts `webServer` entries BEFORE the global setup, and the app needs the migrated
// temp database and the stub URLs at start, so this setup starts everything itself, in order: seed the run dir, start
// the network stub, build, start `next start` + worker (fresh port, never a server the user may have running), then
// export the run info to the test workers. The returned function is the teardown.

import fs from 'node:fs';
import path from 'node:path';
import { appEnvironment, buildApp, startApp } from './app-under-test-processes';
import { startNetworkStub } from './network-stub-server';
import { ABORTED_LOG, RUN_ENV, runPaths } from './run-info';
import { PROJECT_ROOT, seedRunDirectory } from './seed-run-directory';

const FIXTURES = path.join(PROJECT_ROOT, 'tests', 'e2e', 'fixtures');

function summarize(runDir: string, requests: { path: string; known: boolean; server: string }[], egressLog: string): string {
  const byKind = new Map<string, number>();
  for (const r of requests) {
    const kind = r.server === 'https' ? 'cdn' : r.path.startsWith('/browse/') ? 'constructor' : 'storefront';
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
  }
  const unknown = requests.filter((r) => !r.known).length;
  const lines = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
  const aborted = new Map<string, number>();
  for (const line of lines(path.join(runDir, ABORTED_LOG))) {
    const { host, tolerated } = JSON.parse(line) as { host: string; tolerated: boolean };
    const key = `${host}${tolerated ? '' : ' (FAILED THE TEST)'}`;
    aborted.set(key, (aborted.get(key) ?? 0) + 1);
  }
  const summary = {
    stubRequests: requests.length, byKind: Object.fromEntries(byKind), unknownPaths: unknown,
    serverEgressRefused: lines(egressLog).length, browserAborted: Object.fromEntries(aborted),
  };
  fs.writeFileSync(path.join(runDir, 'stub-summary.json'), JSON.stringify(summary, null, 2));
  return JSON.stringify(summary);
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const started = Date.now();
  const { runDir, tls } = seedRunDirectory();
  const paths = runPaths(runDir);
  const stub = await startNetworkStub({ fixturesDir: FIXTURES, tls, logFile: path.join(runDir, 'stub-requests.jsonl') });
  const env = appEnvironment({ dataDir: paths.dataDir, queueDir: paths.queueDir, stubUrl: stub.httpUrl, certFile: tls.certFile, egressLog: paths.egressLog });
  let app;
  try {
    if (process.env.E2E_SKIP_BUILD !== '1') buildApp(env, runDir);
    app = await startApp(env, runDir, paths.dbFile);
  } catch (e) {
    await stub.close();
    throw e;
  }
  Object.assign(process.env, {
    [RUN_ENV.baseUrl]: app.baseUrl, [RUN_ENV.runDir]: runDir, [RUN_ENV.stubUrl]: stub.httpUrl, [RUN_ENV.cdnUrl]: stub.httpsUrl,
  });
  console.log(`[e2e] app ${app.baseUrl}, stub ${stub.httpUrl} + ${stub.httpsUrl}, run dir ${runDir} (ready in ${Math.round((Date.now() - started) / 1000)} s)`);

  return async () => {
    await app.stop();
    await stub.close();
    console.log(`[e2e] stub log: ${summarize(runDir, stub.requests, paths.egressLog)}`);
    if (process.env.E2E_KEEP_RUN_DIR === '1') console.log(`[e2e] run dir kept: ${runDir}`);
    else fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows frees files late
  };
}
