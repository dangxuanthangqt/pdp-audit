import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3';
import { nowIso } from './time';

// Singleton worker lock, stored as one `meta` row so no extra table or file is needed.
// Only one worker may run: it makes "a job is `running` at startup" mean "its worker is dead".
const KEY = 'worker_lock';

/** A live pid with a heartbeat older than this is treated as a recycled pid (e.g. after a reboot). */
export const LOCK_EXPIRY_MS = 10 * 60_000;

/** A live worker beats every 10 s; a lock not refreshed for three beats is not held by a running worker. */
export const LOCK_FRESH_MS = 30_000;

/** `125000` -> "2 min 5 s". Only used in the refusal message. */
function formatAge(ms: number): string {
  const total = Math.max(Math.round(ms / 1000), 0);
  const min = Math.floor(total / 60);
  return min === 0 ? `${total} s` : `${min} min ${total % 60} s`;
}

export class WorkerLockError extends Error {
  constructor(
    public readonly holderPid: number | null,
    public readonly heartbeatAgeMs: number | null = null,
    expiryMs: number = LOCK_EXPIRY_MS,
  ) {
    const who = [holderPid ? `pid ${holderPid}` : null, heartbeatAgeMs === null ? null : `last heartbeat ${formatAge(heartbeatAgeMs)} ago`]
      .filter(Boolean)
      .join(', ');
    super(
      `Another worker is already running${who ? ` (${who})` : ''}. Stop it first, or wait for it to finish. ` +
        `If no worker is running (crash, reboot, recycled pid), the lock expires ${Math.round(expiryMs / 60_000)} min after its last heartbeat; ` +
        'to clear it now, run: npm run worker:unlock',
    );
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
    if (!Number.isInteger(v.pid) || (v.pid as number) <= 0 || typeof v.token !== 'string') return null; // pid 0 / negative would make process.kill() probe a whole process group
    return { pid: v.pid as number, token: v.token, heartbeatAt: v.heartbeatAt ?? '', heartbeatMs: v.heartbeatMs ?? 0 };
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
    if (alive) throw new WorkerLockError(held.pid, now.getTime() - held.heartbeatMs, expiryMs);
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

export type ClearLockResult =
  | { status: 'none' }
  | { status: 'cleared'; pid: number | null; heartbeatAgeMs: number | null }
  | { status: 'refused'; pid: number; heartbeatAgeMs: number };

/**
 * `npm run worker:unlock`: remove a lock left by a crash or a reboot (a recycled pid looks alive for up to
 * LOCK_EXPIRY_MS). Refused while the holder is alive AND beat in the last LOCK_FRESH_MS, i.e. a worker really runs;
 * `force` removes it anyway. The web app never takes this lock, so it may stay open.
 */
export function clearWorkerLock(sqlite: Database, opts: { force?: boolean; now?: Date } = {}): ClearLockResult {
  const now = (opts.now ?? new Date()).getTime();
  const attempt = sqlite.transaction((): ClearLockResult => {
    const row = sqlite.prepare('select value from meta where key = ?').get(KEY) as { value: string | null } | undefined;
    if (!row) return { status: 'none' };
    const held = parse(row.value);
    const age = held ? now - held.heartbeatMs : null;
    if (held && age !== null && !opts.force && age < LOCK_FRESH_MS && isProcessAlive(held.pid)) {
      return { status: 'refused', pid: held.pid, heartbeatAgeMs: age };
    }
    sqlite.prepare('delete from meta where key = ?').run(KEY);
    return { status: 'cleared', pid: held?.pid ?? null, heartbeatAgeMs: age };
  });
  return attempt.immediate();
}
