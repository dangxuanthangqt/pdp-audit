// What a person may write on a catalog rule (plan 261202-0025 phase 07): a note of 1–2000 characters (trimmed) and, when
// they want, a decision (who decided and on what basis; the shape every rule decision has). The rule code itself is
// checked against the catalog by the route (`isCatalogRuleId`), not here, so the schema stays pure.

import { z } from 'zod';
import { CATALOG_ID } from '../catalog/catalog-schema';
import { Decision } from '../decision-schema';

export const NOTE_MAX = 2000;
/** Who decided and the source: one short line each. */
export const DECISION_TEXT_MAX = 200;
/** The decision's own note. */
export const DECISION_NOTE_MAX = 2000;

const Text = z.string().trim().min(1).max(DECISION_TEXT_MAX);
const NoteDecision = z.strictObject({
  decided_by: Text,
  decided_on: z.iso.date().optional(),
  source: Text,
  note: z.string().trim().min(1).max(DECISION_NOTE_MAX).optional(),
}) satisfies z.ZodType<Decision, unknown>;

export const CatalogNoteBody = z.strictObject({
  note: z.string().trim().min(1).max(NOTE_MAX),
  decision: NoteDecision.optional(),
});

export type CatalogNoteBody = z.output<typeof CatalogNoteBody>;

/** A rule code that looks like one and is in the catalog (`catalogIds`: the codes of the loaded catalog). */
export const isCatalogRuleId = (ruleId: string, catalogIds: Iterable<string>): boolean => CATALOG_ID.test(ruleId) && new Set(catalogIds).has(ruleId);
