import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3';
import { nowIso } from './time';

// Singleton worker lock, stored as one `meta` row so no extra table or file is needed.
// Only one worker may run: it makes "a job is `running` at startup" mean "its worker is dead".
const KEY = 'worker_lock';

/** A live pid with a heartbeat older than this is treated as a recycled pid (e.g. after a reboot). */
export const LOCK_EXPIRY_MS = 10 * 60_000;

export class WorkerLockError extends Error {
  constructor(public readonly holderPid: number | null) {
    super(`Another worker is already running${holderPid ? ` (pid ${holderPid})` : ''}. Stop it first, or wait for it to finish.`);
    this.name = 'WorkerLockError';
  }
}

interface LockValue {
  pid: number;
  token: string;
  heartbeatAt: string; // nowIso(): for humans reading the table
  heartbeatMs: number; // epoch ms: for the expiry arithmetic (naive local strings are ambiguous)
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'; // exists, owned by someone else
  }
}

function parse(raw: string | null | undefined): LockValue | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<LockValue>;
    if (typeof v.pid !== 'number' || typeof v.token !== 'string') return null;
    return { pid: v.pid, token: v.token, heartbeatAt: v.heartbeatAt ?? '', heartbeatMs: v.heartbeatMs ?? 0 };
  } catch {
    return null; // corrupt row: nobody can be relying on it
  }
}

const serialize = (token: string, now: Date): string =>
  JSON.stringify({ pid: process.pid, token, heartbeatAt: nowIso(now), heartbeatMs: now.getTime() } satisfies LockValue);

/** Take the lock or throw WorkerLockError. Returns the token that proves ownership. */
export function acquireWorkerLock(sqlite: Database, now: Date = new Date(), expiryMs = LOCK_EXPIRY_MS): string {
  const token = randomUUID();
  const attempt = sqlite.transaction(() => {
    const held = parse((sqlite.prepare('select value from meta where key = ?').get(KEY) as { value: string | null } | undefined)?.value);
    const alive = held !== null && isProcessAlive(held.pid) && now.getTime() - held.heartbeatMs < expiryMs;
    if (alive) throw new WorkerLockError(held.pid);
    sqlite
      .prepare('insert into meta(key, value) values (?, ?) on conflict(key) do update set value = excluded.value')
      .run(KEY, serialize(token, now));
  });
  attempt.immediate(); // write lock up front: two starting workers cannot both read "free"
  return token;
}

/** Refresh the lock heartbeat. Returns false when the lock is no longer ours. */
export function touchWorkerLock(sqlite: Database, token: string, now: Date = new Date()): boolean {
  return (
    sqlite
      .prepare("update meta set value = ? where key = ? and json_extract(value, '$.token') = ?")
      .run(serialize(token, now), KEY, token).changes > 0
  );
}

export function releaseWorkerLock(sqlite: Database, token: string): void {
  sqlite.prepare("delete from meta where key = ? and json_extract(value, '$.token') = ?").run(KEY, token);
}
