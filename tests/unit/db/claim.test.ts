import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { openDatabase } from '@/lib/db/client';
import { claimNextJob } from '@/worker/claim';
import { useTempDb } from './helpers/temp-db';

const NOW = '2026-11-30T10:00:00.000Z';

describe('claimNextJob', () => {
  const temp = useTempDb();

  it('returns null when the queue is empty', () => {
    const { sqlite } = temp.open();
    expect(claimNextJob(sqlite, NOW)).toBeNull();
  });

  it('claims the oldest queued job and stamps started_at and heartbeat_at', () => {
    const h = temp.open();
    const first = enqueueJob(h.db, { type: 'noop' }, NOW);
    enqueueJob(h.db, { type: 'noop' }, NOW);
    const id = claimNextJob(h.sqlite, NOW);
    expect(id).toBe(first);
    expect(getJob(h.db, first)).toMatchObject({ status: 'running', startedAt: NOW, heartbeatAt: NOW });
  });

  it('claims nothing while another job is running', () => {
    const h = temp.open();
    enqueueJob(h.db, { type: 'noop' }, NOW);
    enqueueJob(h.db, { type: 'noop' }, NOW);
    expect(claimNextJob(h.sqlite, NOW)).not.toBeNull();
    expect(claimNextJob(h.sqlite, NOW)).toBeNull();
  });

  it('ignores done and failed jobs', () => {
    const h = temp.open();
    h.sqlite.prepare("insert into jobs(type, status, created_at) values ('noop', 'done', ?), ('noop', 'failed', ?)").run(NOW, NOW);
    expect(claimNextJob(h.sqlite, NOW)).toBeNull();
  });

  it('hands one job to exactly one of two connections, 100 rounds', () => {
    const file = path.join(temp.newDir(), 'race.db');
    const a = temp.open(file);
    const b = openDatabase(file);
    try {
      for (let round = 0; round < 100; round++) {
        const id = enqueueJob(a.db, { type: 'noop' }, NOW);
        const winners = [claimNextJob(a.sqlite, NOW), claimNextJob(b.sqlite, NOW)].filter((x) => x !== null);
        expect(winners).toEqual([id]);
        a.sqlite.prepare("update jobs set status='done' where id=?").run(id);
      }
    } finally {
      b.sqlite.close();
    }
  });

  it('survives a real race between two threads, 100 rounds', async () => {
    const file = path.join(temp.newDir(), 'threads.db');
    const h = temp.open(file);
    const gate = new Int32Array(new SharedArrayBuffer(4));
    const racerPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'helpers', 'claim-racer.mjs');
    const racers = [0, 1].map(() => new Worker(racerPath, { workerData: { file, sab: gate.buffer } }));
    const inbox = racers.map((w) => {
      const queue: Array<{ round?: number; id?: number | null; ready?: boolean }> = [];
      const waiters: Array<() => void> = [];
      w.on('message', (m) => {
        queue.push(m);
        waiters.shift()?.();
      });
      return {
        async next() {
          while (queue.length === 0) await new Promise<void>((r) => waiters.push(r));
          return queue.shift()!;
        },
      };
    });
    try {
      await Promise.all(inbox.map((i) => i.next())); // both connections are open
      for (let round = 1; round <= 100; round++) {
        const id = enqueueJob(h.db, { type: 'noop' }, NOW);
        Atomics.store(gate, 0, round);
        Atomics.notify(gate, 0);
        const replies = await Promise.all(inbox.map((i) => i.next()));
        const winners = replies.map((r) => r.id).filter((x) => x !== null);
        expect(winners).toEqual([id]);
        h.sqlite.prepare("update jobs set status='done' where id=?").run(id);
      }
    } finally {
      Atomics.store(gate, 0, -1);
      Atomics.notify(gate, 0);
      await Promise.all(racers.map((w) => w.terminate()));
    }
  });
});
