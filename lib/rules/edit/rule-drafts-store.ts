// The `rule_drafts` rows (migration 0002): a rules change prepared for review, applied later as ONE change set. Only
// two kinds of row are never deleted: an applied draft (its images let the change be undone). Open and discarded drafts
// are cleaned up to the newest KEEP_UNAPPLIED_DRAFTS, so abandoned imports do not pile up.
// `candidate_json` holds the CHANGE the candidate is made from (a file's text, or the units): applying prepares it
// again on the rules as they are then, so nothing stored is trusted as already validated.

import { and, desc, eq, inArray, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import type { DbHandle } from '@/lib/db/client';
import { ruleDrafts, type RuleDraftKind, type RuleDraftRow, type RuleDraftStatus } from '@/lib/db/schema/rule-drafts';
import { nowIso } from '@/lib/db/time';
import type { RuleChange } from './prepare-rule-change';
import { cancelImpactJob } from './impact-job-queue';
import { RuleDraftError } from './rule-draft-errors';
import { parseUnitImages, unitImagesJson, type UnitImages } from './touched-unit-images';

export const KEEP_UNAPPLIED_DRAFTS = 20;

type Db = Pick<DbHandle, 'db'>;

const Unit = z.object({ unit: z.string(), value: z.unknown() });
const StoredChange = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), text: z.string(), fileName: z.string() }),
  z.object({ kind: z.literal('unit'), unit: z.string(), value: z.unknown() }),
  z.object({ kind: z.literal('units'), units: z.array(Unit) }),
]);

export interface NewDraft {
  readonly kind: RuleDraftKind;
  readonly actor: string;
  readonly baseVersion: number;
  readonly change: RuleChange;
  readonly fileSha256?: string | null;
  readonly undoOfSetId?: number | null;
}

export interface RuleDraft {
  readonly id: number;
  readonly createdAt: string;
  readonly kind: RuleDraftKind;
  readonly actor: string;
  readonly baseVersion: number;
  readonly change: RuleChange;
  readonly fileName: string | null;
  readonly fileSha256: string | null;
  readonly undoOfSetId: number | null;
  readonly status: RuleDraftStatus;
  readonly appliedChangeSetId: number | null;
  readonly beforeUnits: UnitImages | null;
  readonly afterUnits: UnitImages | null;
  /** The impact job (phase 03) and the result it wrote (JSON text; read through impact-state.ts). */
  readonly impactJobId: number | null;
  readonly impactJson: string | null;
}

export function createDraft(h: Db, draft: NewDraft, at: string = nowIso()): number {
  const { id } = h.db
    .insert(ruleDrafts)
    .values({
      createdAt: at,
      kind: draft.kind,
      actor: draft.actor,
      baseVersion: draft.baseVersion,
      candidateJson: JSON.stringify(draft.change),
      fileName: draft.change.kind === 'file' ? draft.change.fileName : null,
      fileSha256: draft.fileSha256 ?? null,
      undoOfSetId: draft.undoOfSetId ?? null,
      status: 'open',
    })
    .returning({ id: ruleDrafts.id })
    .get();
  const unapplied: RuleDraftStatus[] = ['open', 'discarded'];
  const keep = h.db.select({ id: ruleDrafts.id }).from(ruleDrafts).where(inArray(ruleDrafts.status, unapplied)).orderBy(desc(ruleDrafts.id)).limit(KEEP_UNAPPLIED_DRAFTS).all();
  h.db.delete(ruleDrafts).where(and(inArray(ruleDrafts.status, unapplied), notInArray(ruleDrafts.id, keep.map((r) => r.id)))).run();
  return id;
}

function fromRow(row: RuleDraftRow): RuleDraft {
  let change: RuleChange | null = null;
  try {
    const parsed = StoredChange.safeParse(JSON.parse(row.candidateJson));
    if (parsed.success) change = parsed.data as RuleChange;
  } catch {
    // reported below
  }
  if (!change) throw new RuleDraftError('DRAFT_CORRUPT', `draft ${row.id} cannot be read (its stored change is not valid)`);
  return {
    id: row.id,
    createdAt: row.createdAt,
    kind: row.kind,
    actor: row.actor,
    baseVersion: row.baseVersion,
    change,
    fileName: row.fileName,
    fileSha256: row.fileSha256,
    undoOfSetId: row.undoOfSetId,
    status: row.status,
    appliedChangeSetId: row.appliedChangeSetId,
    beforeUnits: parseUnitImages(row.beforeUnitsJson),
    afterUnits: parseUnitImages(row.afterUnitsJson),
    impactJobId: row.impactJobId,
    impactJson: row.impactJson,
  };
}

export function getDraft(h: Db, id: number): RuleDraft | null {
  const row = h.db.select().from(ruleDrafts).where(eq(ruleDrafts.id, id)).get();
  return row ? fromRow(row) : null;
}

/** The applied draft that wrote change set `changeSetId`, if any. */
export function findAppliedDraftBySet(h: Db, changeSetId: number): RuleDraft | null {
  const row = h.db.select().from(ruleDrafts).where(and(eq(ruleDrafts.appliedChangeSetId, changeSetId), eq(ruleDrafts.status, 'applied'))).get();
  return row ? fromRow(row) : null;
}

/** An open draft → discarded. DRAFT_NOT_FOUND / DRAFT_NOT_OPEN otherwise (an applied draft is never changed). */
export function discardDraft(h: Db, id: number): void {
  // One transaction: the draft is never discarded with its impact job left running, nor the job cancelled with the draft still open.
  h.db.transaction((tx) => {
    const done = tx.update(ruleDrafts).set({ status: 'discarded' }).where(and(eq(ruleDrafts.id, id), eq(ruleDrafts.status, 'open'))).run();
    if (done.changes === 1) {
      cancelImpactJob(tx, id);
      return;
    }
    if (!tx.select({ id: ruleDrafts.id }).from(ruleDrafts).where(eq(ruleDrafts.id, id)).get()) throw new RuleDraftError('DRAFT_NOT_FOUND', `draft ${id} not found`);
    throw new RuleDraftError('DRAFT_NOT_OPEN', `draft ${id} is not open`);
  });
}

/** In the applying transaction: the draft is applied as change set `changeSetId`, with the images of the touched units. */
export function markDraftApplied(h: Db, id: number, applied: { changeSetId: number; before: UnitImages; after: UnitImages }): void {
  const done = h.db
    .update(ruleDrafts)
    .set({ status: 'applied', appliedChangeSetId: applied.changeSetId, beforeUnitsJson: unitImagesJson(applied.before), afterUnitsJson: unitImagesJson(applied.after) })
    .where(and(eq(ruleDrafts.id, id), eq(ruleDrafts.status, 'open')))
    .run();
  if (done.changes !== 1) throw new RuleDraftError('DRAFT_NOT_OPEN', `draft ${id} is not open`);
}
