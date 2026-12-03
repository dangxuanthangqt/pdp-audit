// Put a job on the queue (web route and CLI). Refuses a second job of the same type and payload while one is queued or
// running, and refuses checking jobs while a rule file is invalid (decision W4: the worker checks again before it
// runs). The duplicate check and the insert share one IMMEDIATE transaction, so two requests cannot both pass it.

import { and, eq, inArray } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { jobs, type JobRow } from '@/lib/db/schema/jobs';
import { nowIso } from '@/lib/db/time';
import { loadAllRules, ruleErrorLines, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { CHECKING_JOB_TYPES, stripRemovedScanKeys, WORKER_PAYLOADS } from './job-types';

export type EnqueueResult =
  | { status: 'created'; job: JobRow }
  | { status: 'duplicate'; job: JobRow }
  | { status: 'rules-invalid'; errors: string[] };

export interface EnqueueOptions {
  createdBy?: string | null;
  /** Rule loader (tests point it at a broken file); default loadAllRules(). */
  loadRules?: () => LoadRulesResult;
}

/**
 * The payload as the worker will read it (defaults filled in, keys in schema order), so the same request made by the web
 * (`{force}`) and by the CLI (`{force, upload: null}`) is one job. Unknown types and unreadable payloads stay as given.
 */
function normalisedPayload(type: string, payload: unknown): unknown {
  if (!Object.hasOwn(WORKER_PAYLOADS, type)) return payload ?? null;
  const given = type === 'scan' ? stripRemovedScanKeys(payload ?? {}) : (payload ?? {}); // a scan queued before offline scans were removed
  const parsed = WORKER_PAYLOADS[type as keyof typeof WORKER_PAYLOADS].safeParse(given);
  return parsed.success ? parsed.data : (payload ?? null);
}

/** Stable text of a payload for the duplicate check. */
const payloadKey = (type: string, payload: unknown): string => JSON.stringify(normalisedPayload(type, payload));

/** Lines naming every invalid rule file, or null when the rules load. */
export function ruleProblems(load: () => LoadRulesResult = loadAllRules): string[] | null {
  const r = load();
  return r.ok ? null : ruleErrorLines(r.errors);
}

export function enqueueUnique(h: DbHandle, type: string, payload: unknown, opts: EnqueueOptions = {}): EnqueueResult {
  if (CHECKING_JOB_TYPES.has(type)) {
    const errors = ruleProblems(opts.loadRules);
    if (errors) return { status: 'rules-invalid', errors };
  }
  const key = payloadKey(type, payload);
  return h.db.transaction((tx) => {
    const pending = tx.select().from(jobs).where(and(eq(jobs.type, type), inArray(jobs.status, ['queued', 'running']))).all();
    const same = pending.find((j) => payloadKey(type, j.payload) === key);
    if (same) return { status: 'duplicate', job: same } as const;
    const job = tx.insert(jobs).values({ type, payload: normalisedPayload(type, payload), createdBy: opts.createdBy ?? null, createdAt: nowIso() })
      .returning().get();
    return { status: 'created', job } as const;
  }, { behavior: 'immediate' });
}
