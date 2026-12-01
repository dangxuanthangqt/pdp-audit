// scripts/start supervisor with fake children (phase 10): who gets which stop request, when, and the launcher's exit code.
// The worker is always asked to stop through its IPC channel ({type:'shutdown'}, same path as its SIGINT handler: the job
// ends "stopped" and the singleton lock is released), on every OS and for every reason. A signal would be wrong there:
// on Windows kill() is TerminateProcess (no cleanup), and on POSIX a second stop signal makes the worker exit at once.
// The web app: POSIX children run in their own process group, so it gets exactly ONE SIGTERM; on Windows Ctrl+C reaches
// every process on the console, so the supervisor only waits, and terminates it itself only when the worker died.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { superviseChildren, type SupervisedChild } from '@/scripts/start/supervise-children';

type StopRequest = NodeJS.Signals | 'shutdown';

interface FakeChild extends SupervisedChild {
  /** Signals and IPC shutdown messages received, in order. */
  signals: StopRequest[];
  exit(code: number | null, signal?: NodeJS.Signals | null): void;
}

/** `ipc`: 'open' = has a working IPC channel (the worker), 'gone' = had one, now closed; absent = none (the web app). */
function fakeChild(name: string, opts: { exitOn?: StopRequest[]; ipc?: 'open' | 'gone' } = {}): FakeChild {
  let running = true;
  let resolveExit!: (r: { code: number | null; signal: NodeJS.Signals | null }) => void;
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((r) => (resolveExit = r));
  const receive = (what: StopRequest) => {
    child.signals.push(what);
    if (opts.exitOn?.includes(what)) queueMicrotask(() => child.exit(what === 'shutdown' ? 0 : null, what === 'shutdown' ? null : what));
  };
  const child: FakeChild = {
    name,
    signals: [],
    exited,
    isRunning: () => running,
    kill: receive,
    exit(code, signal = null) {
      if (!running) return;
      running = false;
      resolveExit({ code, signal });
    },
  };
  if (opts.ipc) child.requestStop = () => (opts.ipc === 'open' ? (receive('shutdown'), true) : false);
  return child;
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('superviseChildren', () => {
  const lines: string[] = [];
  const log = (l: string) => void lines.push(l);
  beforeEach(() => {
    vi.useFakeTimers();
    lines.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('POSIX Ctrl+C: the worker gets the shutdown message, the web app exactly one SIGTERM; exit code 0', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { ipc: 'open', exitOn: ['shutdown'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    await flush();
    expect([web.signals, worker.signals]).toEqual([['SIGTERM'], ['shutdown']]);
    await expect(sup.done).resolves.toBe(0);
  });

  it('Windows Ctrl+C: no signal is sent (the children got the console event); the worker also gets the message', async () => {
    const web = fakeChild('web');
    const worker = fakeChild('worker', { ipc: 'open' });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    await flush();
    worker.exit(0);
    web.exit(130);
    await expect(sup.done).resolves.toBe(0);
    expect([web.signals, worker.signals]).toEqual([[], ['shutdown']]);
  });

  it('a child that does not stop within the grace period is killed (SIGKILL)', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { ipc: 'open', exitOn: ['SIGKILL'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    web.exit(130);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(worker.signals).toEqual(['shutdown']);
    await vi.advanceTimersByTimeAsync(1);
    expect(worker.signals).toEqual(['shutdown', 'SIGKILL']);
    await expect(sup.done).resolves.toBe(0);
  });

  it('the web app dies on Windows: the worker is asked to stop through IPC, never terminated (it releases its lock)', async () => {
    const web = fakeChild('web');
    const worker = fakeChild('worker', { ipc: 'open', exitOn: ['shutdown'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    web.exit(1);
    await flush();
    expect(worker.signals).toEqual(['shutdown']);
    await expect(sup.done).resolves.toBe(1);
    expect(lines.join('\n')).toMatch(/web exited with code 1.*stopping/);
  });

  it('the worker dies: the web app is stopped (also on Windows) and the launcher exits with the dead child code', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { ipc: 'open' });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    worker.exit(1);
    await flush();
    expect(web.signals).toEqual(['SIGTERM']);
    await expect(sup.done).resolves.toBe(1);
    expect(lines.join('\n')).toMatch(/worker exited with code 1.*stopping/);
  });

  it('a worker whose IPC channel is gone gets SIGTERM instead', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { ipc: 'gone', exitOn: ['SIGTERM'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    sup.stop('SIGTERM received', 'signal');
    await flush();
    expect([web.signals, worker.signals]).toEqual([['SIGTERM'], ['SIGTERM']]);
    await expect(sup.done).resolves.toBe(0);
  });

  it('a second stop request while stopping kills at once', async () => {
    const web = fakeChild('web', { exitOn: ['SIGKILL'] });
    const worker = fakeChild('worker', { ipc: 'open', exitOn: ['SIGKILL'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    sup.stop('SIGINT received', 'signal');
    await flush();
    expect([web.signals, worker.signals]).toEqual([['SIGTERM', 'SIGKILL'], ['shutdown', 'SIGKILL']]);
    await expect(sup.done).resolves.toBe(0);
  });

  it('a child already gone is never signalled', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { ipc: 'open' });
    worker.exit(0);
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    await flush();
    expect(worker.signals).toEqual([]);
    expect(web.signals).toEqual(['SIGTERM']);
    await expect(sup.done).resolves.toBe(0);
  });
});
