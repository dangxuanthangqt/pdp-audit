// The app under test: a production build (`next build`, skipped with E2E_SKIP_BUILD=1 when `.next` is current), then
// `next start` on a free port bound to 127.0.0.1 and the worker, both with the run's environment. Output goes to log
// files in the run dir; the tail is shown when a process fails to come up.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { PROJECT_ROOT } from './seed-run-directory';

const require = createRequire(import.meta.url);
const NEXT_BIN = require.resolve('next/dist/bin/next');
const READY_TIMEOUT_MS = 90_000;

export interface AppEnvInput {
  dataDir: string;
  queueDir: string;
  stubUrl: string;
  certFile: string;
  egressLog: string;
}

/** Everything the web app and the worker read, pointed at this run; outside hosts at the stub. */
export function appEnvironment(i: AppEnvInput): NodeJS.ProcessEnv {
  const guard = pathToFileURL(path.join(import.meta.dirname, 'egress-guard.mjs')).href;
  return {
    ...process.env,
    NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
    PDP_DATA_DIR: i.dataDir, PDP_AI_QUEUE_DIR: i.queueDir,
    LOVEPOP_BASE_URL: i.stubUrl, CONSTRUCTOR_URL: i.stubUrl, PDP_IMAGE_HOSTS: '127.0.0.1', PDP_HOLIDAYS_OFFLINE: '1',
    CF_SECRET_HEADER_NAME: '', CF_SECRET_HEADER_VALUE: '', NODE_EXTRA_CA_CERTS: i.certFile,
    E2E_EGRESS_LOG: i.egressLog, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${guard}`.trim(),
  };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });
}

const tail = (file: string): string => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').slice(-40).join('\n') : '');

/** `next build` with the run's env (the build never opens the database; fonts are fetched from Google at build time). */
export function buildApp(env: NodeJS.ProcessEnv, runDir: string): void {
  const log = path.join(runDir, 'next-build.log');
  const buildEnv = { ...env, NODE_OPTIONS: process.env.NODE_OPTIONS ?? '' }; // the build downloads fonts: no egress guard
  const r = spawnSync(process.execPath, [NEXT_BIN, 'build'], { cwd: PROJECT_ROOT, env: buildEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  fs.writeFileSync(log, `${r.stdout ?? ''}\n${r.stderr ?? ''}`);
  if (r.status !== 0) throw new Error(`next build failed (exit ${r.status ?? r.signal}); log ${log}:\n${tail(log)}`);
}

function spawnLogged(name: string, args: string[], env: NodeJS.ProcessEnv, runDir: string): { child: ChildProcess; log: string } {
  const log = path.join(runDir, `${name}.log`);
  const out = fs.openSync(log, 'a');
  const child = spawn(process.execPath, args, { cwd: PROJECT_ROOT, env, stdio: ['ignore', out, out] });
  fs.closeSync(out);
  return { child, log };
}

async function waitFor(what: string, log: string, child: ChildProcess, ready: () => Promise<boolean>): Promise<void> {
  const until = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`${what} exited with code ${child.exitCode}; log ${log}:\n${tail(log)}`);
    if (await ready().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${what} not ready after ${READY_TIMEOUT_MS / 1000} s; log ${log}:\n${tail(log)}`);
}

/** The worker took its singleton lock: it is polling for jobs. */
const workerHoldsLock = (dbFile: string): boolean => {
  const db = new Database(dbFile, { readonly: true, timeout: 5000 });
  try {
    return db.prepare("SELECT 1 FROM meta WHERE key = 'worker_lock'").get() !== undefined;
  } finally {
    db.close();
  }
};

export interface RunningApp {
  baseUrl: string;
  stop(): Promise<void>;
}

export async function startApp(env: NodeJS.ProcessEnv, runDir: string, dbFile: string): Promise<RunningApp> {
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const web = spawnLogged('next-start', [NEXT_BIN, 'start', '--hostname', '127.0.0.1', '--port', String(port)], env, runDir);
  // `node --import tsx` rather than the tsx CLI: one process, so stopping it stops the worker on Windows too.
  const worker = spawnLogged('worker', ['--import', 'tsx', 'worker/main.ts'], env, runDir);
  const stop = async () => {
    await Promise.all([web.child, worker.child].map((c) => new Promise<void>((resolve) => {
      if (c.exitCode !== null || c.signalCode !== null) return resolve();
      c.once('exit', () => resolve());
      c.kill('SIGTERM');
      setTimeout(() => c.kill('SIGKILL'), 10_000).unref();
    })));
  };
  try {
    await waitFor('next start', web.log, web.child, async () => (await fetch(`${baseUrl}/api/health`)).ok);
    await waitFor('worker', worker.log, worker.child, async () => workerHoldsLock(dbFile));
  } catch (e) {
    await stop();
    throw e;
  }
  return { baseUrl, stop };
}
