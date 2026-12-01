// The launcher's real stop path for the worker (phase 10, reviewer W3): when the web app dies on its own, the supervisor
// asks the REAL worker (worker/main.ts through tsx, spawned like scripts/start.ts does) to stop through its IPC channel.
// The worker then takes its graceful path: logs the request, releases its singleton lock and exits 0. Before, it got
// SIGTERM, which on Windows is TerminateProcess and leaves the lock behind.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { spawnSupervisedChild } from '@/scripts/start/spawn-supervised-child';
import { childSpecs } from '@/scripts/start/start-plan';
import { superviseChildren, type SupervisedChild } from '@/scripts/start/supervise-children';
import { useTempDb } from '../db/helpers/temp-db';

async function until(check: () => boolean, what: string, ms = 30_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('launcher supervisor with the real worker process', () => {
  const temp = useTempDb();

  it('the web app dies: the worker stops through the shutdown message and releases its lock (exit 0, no signal)', async () => {
    const dbFile = path.join(temp.newDir(), 'pdp-audit.db');
    const probe = openDatabase(dbFile); // migrated before the worker starts
    const lockHeld = () => probe.sqlite.prepare("SELECT 1 FROM meta WHERE key = 'worker_lock'").get() !== undefined;

    const lines: string[] = [];
    const spawnOpts = {
      cwd: process.cwd(),
      env: { ...process.env, PDP_DATA_DIR: path.dirname(dbFile) },
      ownProcessGroup: process.platform !== 'win32',
      write: (line: string) => void lines.push(line),
    };
    const workerSpec = childSpecs({ root: process.cwd(), execPath: process.execPath, nextBin: 'unused', port: 3000 })[1]!;
    const web = spawnSupervisedChild({ name: 'web', command: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] }, spawnOpts);
    const worker = spawnSupervisedChild(workerSpec, spawnOpts);
    const children: SupervisedChild[] = [web, worker];
    try {
      const sup = superviseChildren(children, {
        consoleSignalsReachChildren: process.platform === 'win32',
        graceMs: 20_000,
        log: (line) => void lines.push(`start | ${line}`),
      });
      await until(lockHeld, `the worker lock. Output:\n${lines.join('\n')}`);

      web.kill('SIGKILL'); // the web app crashes
      await expect(sup.done).resolves.toBe(1);
      await expect(worker.exited).resolves.toEqual({ code: 0, signal: null });
      const output = lines.join('\n');
      expect(output).toMatch(/shutdown requested by the launcher, stopping/);
      expect(output).not.toMatch(/SIGTERM received/);
      expect(lockHeld()).toBe(false);
    } finally {
      for (const child of children) if (child.isRunning()) child.kill('SIGKILL');
      closeHandle(probe);
    }
  }, 60_000);
});
