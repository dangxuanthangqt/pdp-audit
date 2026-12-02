// Where the impact of a draft stands, as the review screen asks for it: the result the job wrote into
// `rule_drafts.impact_json` (done with its summary, stale, or failed with a code), else the state of the job.
//   queued | running   no result yet; the job is waiting / working
//   done               the summary; for an OPEN draft only while the rules are still at the version it was measured on
//   stale              the rules moved on: the draft must be made again (the same as `now.stale` of the draft)
//   failed             `code`: a code of the draft or the rules (DRAFT_BLOCKED, COMPILED_SHAPE_INVALID, ...), or
//                      IMPACT_JOB_FAILED (the job ended without a result: it failed, was stopped or cancelled),
//                      IMPACT_NOT_COMPUTED (there is no job, or its result cannot be read)
// Codes, not sentences: the screen translates them.

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { jobs } from '@/lib/db/schema/jobs';
import { ruleDrafts } from '@/lib/db/schema/rule-drafts';
import { nowIso } from '@/lib/db/time';
import { ImpactSummarySchema, type ImpactSummary } from './impact-summary';
import type { RuleDraft } from './rule-drafts-store';

type Db = Pick<DbHandle, 'db'>;

/** The codes of an impact that has no result (an object, not `export const X = 'X'`: these are not rule issue codes, they have no rule sentence). */
export const IMPACT_CODES = { jobFailed: 'IMPACT_JOB_FAILED', notComputed: 'IMPACT_NOT_COMPUTED' } as const;

const Stored = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('done'), baseVersion: z.number().int(), computedAt: z.string(), summary: ImpactSummarySchema }),
  z.strictObject({ status: z.literal('stale') }),
  z.strictObject({ status: z.literal('failed'), code: z.string().min(1) }),
]);
export type StoredImpact = z.infer<typeof Stored>;

export type ImpactView =
  | { readonly status: 'queued' | 'running' | 'stale' }
  | { readonly status: 'done'; readonly summary: ImpactSummary }
  | { readonly status: 'failed'; readonly code: string };

export const doneImpact = (baseVersion: number, summary: ImpactSummary): StoredImpact => ({ status: 'done', baseVersion, computedAt: nowIso(), summary });

/**
 * Write the result — only while the draft is open (a discarded or applied draft keeps what it has). False = not written.
 * What is written is checked in the form it will be read back (after JSON: a key that is undefined is dropped), so a bad
 * summary throws here and fails the job (IMPACT_JOB_FAILED) instead of reading as "not computed".
 */
export function recordImpact(h: Db, draftId: number, impact: StoredImpact): boolean {
  const text = JSON.stringify(Stored.parse(JSON.parse(JSON.stringify(impact))));
  const done = h.db.update(ruleDrafts).set({ impactJson: text }).where(and(eq(ruleDrafts.id, draftId), eq(ruleDrafts.status, 'open'))).run();
  return done.changes === 1;
}

export function isDraftOpen(h: Db, draftId: number): boolean {
  return h.db.select({ id: ruleDrafts.id }).from(ruleDrafts).where(and(eq(ruleDrafts.id, draftId), eq(ruleDrafts.status, 'open'))).get() !== undefined;
}

function parseStored(text: string | null): StoredImpact | null | 'unreadable' {
  if (text === null) return null;
  try {
    const parsed = Stored.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : 'unreadable';
  } catch {
    return 'unreadable';
  }
}

const failed = (code: string): ImpactView => ({ status: 'failed', code });

function fromJob(h: Db, jobId: number | null): ImpactView {
  if (jobId === null) return failed(IMPACT_CODES.notComputed);
  const job = h.db.select({ status: jobs.status }).from(jobs).where(eq(jobs.id, jobId)).get();
  if (!job) return failed(IMPACT_CODES.notComputed);
  if (job.status === 'queued' || job.status === 'running') return { status: job.status };
  return failed(job.status === 'failed' ? IMPACT_CODES.jobFailed : IMPACT_CODES.notComputed);
}

/**
 * `rulesVersion`: the rules version now (only an open draft is judged against it; an applied draft has moved the version
 * itself and keeps the impact it was shown).
 */
export function impactView(h: Db, draft: RuleDraft, rulesVersion: number | null): ImpactView {
  const stored = parseStored(draft.impactJson);
  if (stored === 'unreadable') return failed(IMPACT_CODES.notComputed);
  if (stored === null) return fromJob(h, draft.impactJobId);
  if (stored.status === 'done') {
    const moved = draft.status === 'open' && rulesVersion !== null && rulesVersion !== stored.baseVersion;
    return moved ? { status: 'stale' } : { status: 'done', summary: stored.summary };
  }
  return stored.status === 'stale' ? { status: 'stale' } : failed(stored.code);
}
