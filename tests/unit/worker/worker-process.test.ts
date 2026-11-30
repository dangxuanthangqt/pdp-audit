import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { useTempDb } from '../db/helpers/temp-db';

const MAIN = path.join(process.cwd(), 'worker', 'main.ts');
const posix = process.platform !== 'win32'; // Windows has no graceful SIGINT: kill() terminates

interface Child {
  proc: ChildProcess;
  output: () => string;
  exit: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

function startWorker(dataDir: string): Child {
  const proc = spawn(process.execPath, ['--import', 'tsx', MAIN], {
    env: { ...process.env, PDP_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  proc.stdout?.on('data', (d) => (out += d));
  proc.stderr?.on('data', (d) => (out += d));
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) =>
    proc.on('close', (code, signal) => resolve({ code, signal })),
  );
  return { proc, output: () => out, exit };
}

async function until(check: () => boolean, what: string, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

describe('worker process (real entrypoint worker/main.ts)', () => {
  const temp = useTempDb();

  it('claims a noop job to done, then exits cleanly on SIGINT; a second worker is refused', async () => {
    const dir = temp.newDir();
    const seed = openDatabase(path.join(dir, 'pdp-audit.db'));
    const id = enqueueJob(seed.db, { type: 'noop' });
    closeHandle(seed);

    const a = startWorker(dir);
    try {
      const probe = openDatabase(path.join(dir, 'pdp-audit.db'));
      try {
        await until(() => getJob(probe.db, id)?.status === 'done', `noop done. Output:\n${a.output()}`);
        expect(getJob(probe.db, id)).toMatchObject({ status: 'done', error: null });

        const b = startWorker(dir);
        const refused = await b.exit;
        expect(refused.code).toBe(1);
        expect(b.output()).toMatch(/already running/i);

        a.proc.kill('SIGINT');
        const ended = await a.exit;
        if (posix) {
          expect(ended).toEqual({ code: 0, signal: null });
          expect(a.output()).toMatch(/stopped/);
          expect(probe.sqlite.prepare("select count(*) as n from jobs where status='running'").get()).toEqual({ n: 0 });
          expect(probe.sqlite.prepare("select 1 from meta where key='worker_lock'").get()).toBeUndefined();
        }
      } finally {
        closeHandle(probe);
      }
    } finally {
      if (a.proc.exitCode === null && a.proc.signalCode === null) a.proc.kill('SIGKILL');
    }
  }, 60_000);
});
