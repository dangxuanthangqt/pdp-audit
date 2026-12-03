// The decisions of scripts/start.ts, kept free of side effects so they can be tested: what the two children run,
// when the production build is (re)made, how the browser is opened, which port, and the health wait.

import path from 'node:path';

/** Bound to loopback only: the app has no login (phase 01 decision). */
export const APP_HOST = '127.0.0.1';
export const DEFAULT_PORT = 3000;

export interface ChildSpec {
  name: 'web' | 'worker';
  command: string;
  args: string[];
  /** Spawned with an IPC channel, through which the supervisor asks it to stop (worker/shutdown-message.ts). */
  ipc?: true;
}

/**
 * Both children run node itself: no shell, no npx/npm .cmd shims (spawning those on Windows needs a shell, and quoting
 * a folder with spaces through cmd.exe is where things break). The worker runs from source through tsx, like `npm run worker`.
 */
export function childSpecs(opts: { root: string; execPath: string; nextBin: string; port: number }): ChildSpec[] {
  return [
    { name: 'web', command: opts.execPath, args: [opts.nextBin, 'start', '--hostname', APP_HOST, '--port', String(opts.port)] },
    { name: 'worker', command: opts.execPath, args: ['--import', 'tsx', path.join(opts.root, 'worker', 'main.ts')], ipc: true },
  ];
}

/**
 * What runs before the two children: `lib/db/migrate-cli.ts` (migrations, then the rules seed of an empty database)
 * as a child process of its own, from the project folder. Not an import: this launcher runs from any cwd and loads no
 * `@/` module (and no lib/rules), the way the worker is a child too. `--require-rules` makes it fail when the
 * database has no rules, so nothing starts on one.
 */
export function migrateSpec(opts: { root: string; execPath: string }): { command: string; args: string[] } {
  return { command: opts.execPath, args: ['--import', 'tsx', path.join(opts.root, 'lib', 'db', 'migrate-cli.ts'), '--require-rules'] };
}

/** KISS: rebuild only when there is no production build (`.next/BUILD_ID`) or `--build` asks for one. */
export function needsBuild(root: string, opts: { force: boolean; exists: (file: string) => boolean }): boolean {
  return opts.force || !opts.exists(path.join(root, '.next', 'BUILD_ID'));
}

/** The OS command that opens `url` in the default browser. */
export function browserCommand(platform: NodeJS.Platform, url: string): { command: string; args: string[] } {
  if (platform === 'darwin') return { command: 'open', args: [url] };
  // `start` takes the first quoted argument as a window title: the empty one keeps the URL an argument.
  if (platform === 'win32') return { command: 'cmd.exe', args: ['/c', 'start', '', url] };
  return { command: 'xdg-open', args: [url] };
}

/** Env PDP_PORT (default 3000). A value that is not a port number above 1023 is refused, never silently replaced. */
export function appPort(env: Readonly<Record<string, string | undefined>>): number {
  const raw = env.PDP_PORT?.trim();
  if (!raw) return DEFAULT_PORT;
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || port < 1024 || port > 65_535) {
    throw new Error(`PDP_PORT must be a port number from 1024 to 65535 (got "${raw}").`);
  }
  return port;
}

/** One health probe may take this long: a program that accepts the connection but never answers must not hold the
 * launcher (undici alone waits about 5 minutes for the response headers). */
export const HEALTH_PROBE_TIMEOUT_MS = 2000;

export type HealthFetch = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

export interface HealthWaitOptions {
  fetch?: HealthFetch;
  timeoutMs: number;
  intervalMs?: number;
  /** Stop waiting (a child died, Ctrl+C). */
  aborted?: () => boolean;
}

/** One GET /api/health: true when the app answers `{ ok: true }`. Network errors (not started yet) and no answer
 * within HEALTH_PROBE_TIMEOUT_MS (headers and body) are false. */
export async function isHealthy(baseUrl: string, fetchFn: HealthFetch = fetch): Promise<boolean> {
  try {
    const res = await fetchFn(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(HEALTH_PROBE_TIMEOUT_MS) });
    return res.ok && ((await res.json()) as { ok?: unknown }).ok === true;
  } catch {
    return false;
  }
}

/** Poll /api/health until it is ok (true), the timeout passes or the start is aborted (false). */
export async function waitForHealthy(baseUrl: string, opts: HealthWaitOptions): Promise<boolean> {
  const end = Date.now() + opts.timeoutMs;
  while (!opts.aborted?.()) {
    if (await isHealthy(baseUrl, opts.fetch)) return true;
    if (Date.now() >= end) return false;
    await new Promise((resolve) => setTimeout(resolve, opts.intervalMs ?? 500));
  }
  return false;
}
