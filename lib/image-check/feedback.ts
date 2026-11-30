// The reviewer's "Đúng/Sai" on each AI check (new; Python has none). Stored in `image_checks.feedback` as a list of
// entries, each with the prompt version and the `checked_at` of the result it judged. Only the entries of the current
// result are shown and editable; a new check of the product starts without feedback, while the older entries stay
// and keep counting for their prompt version in the accuracy report.

import { eq, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { imageChecks } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import { CHECK_KEYS, isCheckKey } from './results-schema';

export const VERDICTS = ['correct', 'incorrect'] as const;
export type Verdict = (typeof VERDICTS)[number];

const Entry = z.object({
  check_key: z.string(), verdict: z.enum(VERDICTS), note: z.string().nullable(), prompt_version: z.string().nullable(),
  result_checked_at: z.string().nullable(), at: z.string(),
});
type Entry = z.infer<typeof Entry>;

/** A refused feedback request: 400 (bad check key) or 404 (no image check for the product). */
export class FeedbackProblem extends Error {
  constructor(readonly status: 400 | 404, message: string) {
    super(message);
    this.name = 'FeedbackProblem';
  }
}

export interface CurrentFeedback {
  handle: string;
  /** Prompt version of the current result (null for results imported without a manifest, e.g. from Python). */
  prompt_version: string | null;
  checked_at: string | null;
  /** By check key, only the verdicts given on the current result. */
  feedback: Record<string, { verdict: Verdict; note: string | null; at: string }>;
}

/** Stored entries from the raw column text; anything unreadable (a hand-edited cell) is ignored, never fatal. */
function entriesOf(text: string | null): Entry[] {
  let column: unknown;
  try {
    column = text === null ? [] : JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(column)) return [];
  return column.flatMap((e) => {
    const r = Entry.safeParse(e);
    return r.success ? [r.data] : [];
  });
}

/** The columns read raw: the JSON mode of `feedback` would throw on a corrupt cell. */
const COLUMNS = {
  feedback: sql<string | null>`${imageChecks.feedback}`, checkedAt: imageChecks.checkedAt, promptVersion: imageChecks.promptVersion,
};
type Row = { checkedAt: string | null; promptVersion: string | null };

function current(handle: string, row: Row, entries: Entry[]): CurrentFeedback {
  const feedback: CurrentFeedback['feedback'] = {};
  for (const e of entries) {
    if (e.result_checked_at === row.checkedAt) feedback[e.check_key] = { verdict: e.verdict, note: e.note, at: e.at };
  }
  return { handle, prompt_version: row.promptVersion, checked_at: row.checkedAt, feedback };
}

/** The verdicts given on the product's current image check, or null when it was never image-checked. */
export function currentFeedback(h: DbHandle, handle: string): CurrentFeedback | null {
  const row = h.db.select(COLUMNS).from(imageChecks).where(eq(imageChecks.handle, handle)).get();
  return row ? current(handle, row, entriesOf(row.feedback)) : null;
}

export interface FeedbackInput {
  handle: string;
  checkKey: string;
  /** null removes the verdict given on the current result. */
  verdict: Verdict | null;
  note?: string | null;
}

/** Record (or with `verdict: null` remove) the verdict on one check of the current result. */
export function setFeedback(h: DbHandle, input: FeedbackInput, at: string = nowIso()): CurrentFeedback {
  if (!isCheckKey(input.checkKey)) throw new FeedbackProblem(400, `Unknown image check '${input.checkKey}' (one of ${CHECK_KEYS.join(', ')})`);
  return h.db.transaction((tx) => {
    const row = tx.select(COLUMNS).from(imageChecks).where(eq(imageChecks.handle, input.handle)).get();
    if (!row) throw new FeedbackProblem(404, `Product ${input.handle} has no image check yet.`);
    const isThis = (e: Entry) => e.check_key === input.checkKey && e.result_checked_at === row.checkedAt;
    const entries = entriesOf(row.feedback).filter((e) => !isThis(e));
    if (input.verdict !== null) {
      entries.push({ check_key: input.checkKey, verdict: input.verdict, note: input.note || null, prompt_version: row.promptVersion,
        result_checked_at: row.checkedAt, at });
    }
    tx.update(imageChecks).set({ feedback: entries }).where(eq(imageChecks.handle, input.handle)).run();
    return current(input.handle, row, entries);
  }, { behavior: 'immediate' });
}

export interface AccuracyRow {
  prompt_version: string | null;
  judged: number;
  correct: number;
  incorrect: number;
  /** correct / judged. */
  accuracy: number;
  by_check: Record<string, { correct: number; incorrect: number }>;
}

/** Every verdict ever given, grouped by the prompt version of the result it judged (null last). */
export function feedbackAccuracy(h: DbHandle): AccuracyRow[] {
  const groups = new Map<string | null, AccuracyRow>();
  const rows = h.db.select({ feedback: COLUMNS.feedback }).from(imageChecks).where(isNotNull(imageChecks.feedback)).all();
  for (const e of rows.flatMap((r) => entriesOf(r.feedback))) {
    const g = groups.get(e.prompt_version)
      ?? groups.set(e.prompt_version, { prompt_version: e.prompt_version, judged: 0, correct: 0, incorrect: 0, accuracy: 0, by_check: {} }).get(e.prompt_version)!;
    g.judged += 1;
    g[e.verdict] += 1;
    (g.by_check[e.check_key] ??= { correct: 0, incorrect: 0 })[e.verdict] += 1;
  }
  const out = [...groups.values()].map((g) => ({
    ...g, accuracy: g.correct / g.judged,
    by_check: Object.fromEntries(CHECK_KEYS.filter((k) => g.by_check[k]).map((k) => [k, g.by_check[k]!])),
  }));
  return out.sort((a, b) => (a.prompt_version === null ? 1 : b.prompt_version === null ? -1 : a.prompt_version.localeCompare(b.prompt_version, 'en', { numeric: true })));
}
