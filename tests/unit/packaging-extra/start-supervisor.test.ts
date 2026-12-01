// scripts/start supervisor with fake children (phase 10): who gets which signal, when, and the launcher's exit code.
// POSIX: children run in their own process group, so each gets exactly ONE stop signal from the supervisor (a second
// SIGINT makes the worker exit at once, before it releases its lock). Windows: Ctrl+C reaches every process on the
// console, so the supervisor only waits; it terminates a child itself only when the other one died.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { superviseChildren, type SupervisedChild } from '@/scripts/start/supervise-children';

interface FakeChild extends SupervisedChild {
  signals: string[];
  exit(code: number | null, signal?: NodeJS.Signals | null): void;
}

function fakeChild(name: string, opts: { exitOn?: NodeJS.Signals[] } = {}): FakeChild {
  let running = true;
  let resolveExit!: (r: { code: number | null; signal: NodeJS.Signals | null }) => void;
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((r) => (resolveExit = r));
  const child: FakeChild = {
    name,
    signals: [],
    exited,
    isRunning: () => running,
    kill(signal) {
      child.signals.push(signal);
      if (opts.exitOn?.includes(signal)) queueMicrotask(() => child.exit(null, signal));
    },
    exit(code, signal = null) {
      if (!running) return;
      running = false;
      resolveExit({ code, signal });
    },
  };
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

  it('POSIX Ctrl+C: each child gets exactly one SIGTERM, exit code 0 once both are gone', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { exitOn: ['SIGTERM'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    await flush();
    expect([web.signals, worker.signals]).toEqual([['SIGTERM'], ['SIGTERM']]);
    await expect(sup.done).resolves.toBe(0);
  });

  it('Windows Ctrl+C: no signal is sent (the children got the console event), the supervisor waits', async () => {
    const web = fakeChild('web');
    const worker = fakeChild('worker');
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    await flush();
    worker.exit(0);
    web.exit(130);
    await expect(sup.done).resolves.toBe(0);
    expect([web.signals, worker.signals]).toEqual([[], []]);
  });

  it('a child that does not stop within the grace period is killed (SIGKILL)', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker', { exitOn: ['SIGKILL'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    web.exit(130);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(worker.signals).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(worker.signals).toEqual(['SIGKILL']);
    await expect(sup.done).resolves.toBe(0);
  });

  it('one child dies: the other is stopped (also on Windows) and the launcher exits with the dead child code', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker');
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: true, graceMs: 10_000, log });
    worker.exit(1);
    await flush();
    expect(web.signals).toEqual(['SIGTERM']);
    await expect(sup.done).resolves.toBe(1);
    expect(lines.join('\n')).toMatch(/worker exited with code 1.*stopping/);
  });

  it('a second stop request while stopping kills at once', async () => {
    const web = fakeChild('web', { exitOn: ['SIGKILL'] });
    const worker = fakeChild('worker', { exitOn: ['SIGKILL'] });
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    sup.stop('SIGINT received', 'signal');
    sup.stop('SIGINT received', 'signal');
    await flush();
    expect([web.signals, worker.signals]).toEqual([['SIGTERM', 'SIGKILL'], ['SIGTERM', 'SIGKILL']]);
    await expect(sup.done).resolves.toBe(0);
  });

  it('a child already gone is never signalled', async () => {
    const web = fakeChild('web', { exitOn: ['SIGTERM'] });
    const worker = fakeChild('worker');
    worker.exit(0);
    const sup = superviseChildren([web, worker], { consoleSignalsReachChildren: false, graceMs: 10_000, log });
    await flush();
    expect(worker.signals).toEqual([]);
    expect(web.signals).toEqual(['SIGTERM']);
    await expect(sup.done).resolves.toBe(0);
  });
});
