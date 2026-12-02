// The notes people write on catalog rules (table `rule_catalog_notes`, migration 0002), one per rule code. Not a scoring
// rule: nothing here goes to `rule_changes` or the backups; the database backup keeps the notes. A note whose rule left
// the catalog (a code is never reused, it becomes `removed`) is simply never shown.

import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleCatalogNotes } from '@/lib/db/schema/rule-catalog-notes';
import { Decision } from '../decision-schema';
import type { CatalogNoteBody } from './catalog-note-schema';

type Db = Pick<DbHandle, 'db'>;

export interface CatalogNote {
  ruleId: string;
  note: string;
  decision: Decision | null;
  updatedAt: string;
  updatedBy: string;
}

/** The stored decision; a text that no longer parses (a hand edit of the table) reads as no decision. */
function readDecision(json: string | null): Decision | null {
  if (json === null) return null;
  try {
    const parsed = Decision.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Every note, by rule code. */
export function readCatalogNotes(h: Db): Map<string, CatalogNote> {
  const rows = h.db.select().from(ruleCatalogNotes).all();
  return new Map(rows.map((r) => [r.ruleId, { ruleId: r.ruleId, note: r.note, decision: readDecision(r.decisionJson), updatedAt: r.updatedAt, updatedBy: r.updatedBy }]));
}

/** Save the note of a rule (replaces the note, its decision, who and when). */
export function saveCatalogNote(h: Db, ruleId: string, body: CatalogNoteBody, stamp: { at: string; by: string }): CatalogNote {
  const row = { ruleId, note: body.note, decisionJson: body.decision ? JSON.stringify(body.decision) : null, updatedAt: stamp.at, updatedBy: stamp.by };
  h.db.insert(ruleCatalogNotes).values(row).onConflictDoUpdate({ target: ruleCatalogNotes.ruleId, set: { note: row.note, decisionJson: row.decisionJson, updatedAt: row.updatedAt, updatedBy: row.updatedBy } }).run();
  return { ruleId, note: row.note, decision: body.decision ?? null, updatedAt: stamp.at, updatedBy: stamp.by };
}

/** Delete the note of a rule (nothing to delete is fine). */
export function deleteCatalogNote(h: Db, ruleId: string): void {
  h.db.delete(ruleCatalogNotes).where(eq(ruleCatalogNotes.ruleId, ruleId)).run();
}
