// Start PDP Audit (what `Start PDP Audit.bat` runs): migrate the database and seed the rules of an empty one (nothing
// starts without rules), build the app if there is no production build, start the web app (next start on 127.0.0.1) and the worker as two child processes, open the browser once
// /api/health answers. Closing the window or Ctrl+C stops both; when one of them dies the other is stopped too.
//
//   npm run start:all [-- --build] [-- --no-browser]       (= npx tsx scripts/start.ts)
//
// Env: PDP_PORT (default 3000), PDP_NO_BROWSER=1, plus everything in .env.local. Runs from any cwd: it changes to the
// project folder first (rules/, config/, assets/spelling and .env.local are read relative to it); imports stay relative.

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { loadLocalEnv } from '../lib/db/paths';
import { openBrowser, spawnSupervisedChild } from './start/spawn-supervised-child';
import { APP_HOST, appPort, browserCommand, childSpecs, isHealthy, migrateSpec, needsBuild, waitForHealthy } from './start/start-plan';
import { superviseChildren } from './start/supervise-children';

const ROOT = path.resolve(import.meta.dirname, '..');
const STOP_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const;
const HEALTH_TIMEOUT_MS = 60_000;
const GRACE_MS = 10_000;
const isWindows = process.platform === 'win32';
const say = (line: string) => console.log(`start | ${line}`);

/** Migrations, then the rules seed of an empty database (`db:migrate --require-rules`, see migrateSpec). */
function migrate(): boolean {
  const { command, args } = migrateSpec({ root: ROOT, execPath: process.execPath });
  const res = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });
  if (res.status === 0) return true;
  say(
    res.error
      ? `The database step could not run: ${res.error.message}`
      : `The database is not ready (exit code ${res.status ?? res.signal}): nothing was started. Read the lines above; the rules are seeded from rules/rules-seed.json, or restore the latest backup.`,
  );
  return false;
}

async function main(argv: string[]): Promise<number> {
  const started = Date.now();
  process.chdir(ROOT);
  loadLocalEnv();
  const noBrowser = argv.includes('--no-browser') || process.env.PDP_NO_BROWSER?.trim() === '1';
  const port = appPort(process.env);
  const url = `http://${APP_HOST}:${port}`;
  const open = () => (noBrowser ? undefined : openBrowser(browserCommand(process.platform, url), say));

  if (await isHealthy(url)) {
    say(`PDP Audit is already running at ${url} (another window). Opening it.`);
    open();
    return 0;
  }
  if (!migrate()) return 1;

  const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next');
  if (needsBuild(ROOT, { force: argv.includes('--build'), exists: fs.existsSync })) {
    say('Building the app (first start or --build). This takes 1-2 minutes and needs internet (fonts).');
    const built = spawnSync(process.execPath, [nextBin, 'build'], { cwd: ROOT, stdio: 'inherit' });
    if (built.status !== 0) {
      say(`Build failed (exit code ${built.status ?? built.signal}). Check the internet connection, then start again.`);
      return 1;
    }
  }

  const write = (line: string) => console.log(line);
  const children = childSpecs({ root: ROOT, execPath: process.execPath, nextBin, port }).map((spec) =>
    spawnSupervisedChild(spec, { cwd: ROOT, env: process.env, ownProcessGroup: !isWindows, write }),
  );
  const supervisor = superviseChildren(children, { consoleSignalsReachChildren: isWindows, graceMs: GRACE_MS, log: say });
  let stopped = false;
  for (const signal of STOP_SIGNALS) {
    process.on(signal, () => {
      stopped = true;
      supervisor.stop(`${signal} received`, 'signal');
    });
  }
  // Last resort if the launcher itself ends abnormally: never leave a detached child behind.
  process.on('exit', () => children.forEach((c) => c.isRunning() && c.kill('SIGKILL')));
  void supervisor.done.then(() => (stopped = true));

  if (await waitForHealthy(url, { timeoutMs: HEALTH_TIMEOUT_MS, aborted: () => stopped })) {
    say(`PDP Audit is ready at ${url} (${((Date.now() - started) / 1000).toFixed(1)} s). Keep this window open; close it or press Ctrl+C to stop.`);
    open();
  } else if (!stopped) {
    say(`The web app did not answer within ${HEALTH_TIMEOUT_MS / 1000} s. If port ${port} is used by another program, set PDP_PORT in .env.local.`);
  }
  const code = await supervisor.done;
  say(code === 0 ? 'Stopped.' : `Stopped (exit code ${code}); the reason is in the lines above.`);
  return code;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    say(`fatal: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  },
);
