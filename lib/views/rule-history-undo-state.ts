// What the history needs to know about each change set to offer an undo (plan 261202-0025 phase 08):
//   undoable  written through a draft (source import / ui / undo), that draft was applied, and no undo of it is in effect
//   undoneBy  the change set whose undo is in effect on this one (a chain: if that undo was itself undone, this set is
//             in effect again and the undo is the one that shows `undoneBy`)
//   undoOf    the set this one reverses (an `undo` set)
// `undoable` is approximate on purpose: whether a later change set blocks the undo is only known when it is tried
// (createUndoDraft says so, naming the sets), because that needs the stored images of every unit.

import { and, eq, inArray } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleDrafts } from '@/lib/db/schema/rule-drafts';

type Db = Pick<DbHandle, 'db'>;

export interface UndoState {
  undoable: boolean;
  undoneBy: number | null;
  undoOf: number | null;
}

/** Sources written through a draft: only these can have an applied draft to reverse. */
const DRAFT_SOURCES: ReadonlySet<string> = new Set(['import', 'ui', 'undo']);

/** undo set → the set it reverses, for every applied undo draft (few: one per undo anyone made). */
function undoPairs(h: Db): Map<number, number> {
  const rows = h.db.select({ target: ruleDrafts.undoOfSetId, applied: ruleDrafts.appliedChangeSetId }).from(ruleDrafts)
    .where(and(eq(ruleDrafts.kind, 'undo'), eq(ruleDrafts.status, 'applied'))).all();
  return new Map(rows.flatMap((r) => (r.target !== null && r.applied !== null ? [[r.applied, r.target] as const] : [])));
}

/** The undo state of each given set (`id`, `source`); a set the app wrote itself is never undoable. */
export function readUndoStates(h: Db, sets: readonly { id: number; source: string }[]): Map<number, UndoState> {
  const out = new Map<number, UndoState>();
  if (!sets.length) return out;
  const ids = sets.map((s) => s.id);
  const withDraft = new Set(
    h.db.select({ id: ruleDrafts.appliedChangeSetId }).from(ruleDrafts)
      .where(and(eq(ruleDrafts.status, 'applied'), inArray(ruleDrafts.appliedChangeSetId, ids))).all().map((r) => r.id),
  );
  const pairs = undoPairs(h);
  const undoers = new Map<number, number[]>();
  for (const [undo, target] of pairs) undoers.set(target, [...(undoers.get(target) ?? []), undo]);
  // A set is in effect unless an undo of it is itself in effect. Undos always come later than their target (acyclic).
  const effectiveUndoer = new Map<number, number | null>();
  const undoneBy = (id: number): number | null => {
    if (effectiveUndoer.has(id)) return effectiveUndoer.get(id)!;
    const live = (undoers.get(id) ?? []).filter((u) => undoneBy(u) === null).sort((a, b) => b - a)[0] ?? null;
    effectiveUndoer.set(id, live);
    return live;
  };
  for (const s of sets) {
    const by = undoneBy(s.id);
    out.set(s.id, { undoable: DRAFT_SOURCES.has(s.source) && withDraft.has(s.id) && by === null, undoneBy: by, undoOf: pairs.get(s.id) ?? null });
  }
  return out;
}
