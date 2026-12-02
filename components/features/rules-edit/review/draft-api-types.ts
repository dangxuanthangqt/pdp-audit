// What the draft routes (app/api/rules/drafts*) answer, as the review screens read it: one zod schema per answer, so a
// shape that drifts shows as an error in the screen and in tests/unit/rules-edit-ui/draft-api-contract.test.ts (which
// parses the real routes), never as a half-empty block. The impact summary is the server's own schema.

import { z } from 'zod';
import { ImpactSummarySchema } from '@/lib/rules/edit/impact-summary';

/** A rule issue as the API sends it: the sentence is a full message key (`ruleIssues.…`) with its values, to translate. */
export const IssueViewSchema = z.object({
  code: z.string(),
  severity: z.enum(['error', 'warning', 'info']),
  unit: z.string(),
  path: z.string(),
  sentence: z.object({ key: z.string(), params: z.record(z.string(), z.string()) }),
  location: z.object({ display: z.string(), filePointer: z.string().nullable(), technical: z.string() }),
});
export type IssueView = z.infer<typeof IssueViewSchema>;

/** `old`/`new` are absent when the value did not exist before / does not exist after (JSON has no undefined; zod 4 needs `.optional()` for an absent key). */
const LeafSchema = z.object({ path: z.string(), old: z.unknown().optional(), new: z.unknown().optional(), oldPosition: z.number().optional(), newPosition: z.number().optional() });
export const UnitDiffSchema = z.object({
  unit: z.string(),
  kind: z.string(),
  change: z.enum(['added', 'changed', 'removed']),
  leaves: z.array(LeafSchema),
});
export type UnitDiff = z.infer<typeof UnitDiffSchema>;
export type UnitDiffLeaf = UnitDiff['leaves'][number];

/** POST /api/rules/drafts (an upload). `draftId` is null when nothing was stored: blocked, or nothing to change. */
export const CheckResult = z.object({
  draftId: z.number().int().nullable(),
  canApply: z.boolean(),
  nothingChanged: z.boolean(),
  blocking: z.array(IssueViewSchema),
  warnings: z.array(IssueViewSchema),
  diff: z.array(UnitDiffSchema),
  rulesVersion: z.number().int(),
  file: z.object({ fileName: z.string(), scope: z.enum(['full', 'partial']).nullable(), rulesVersion: z.number().int().nullable(), sha256: z.string() }).optional(),
});
export type CheckResult = z.infer<typeof CheckResult>;

export const ImpactViewSchema = z.discriminatedUnion('status', [
  z.object({ status: z.enum(['queued', 'running', 'stale']) }),
  z.object({ status: z.literal('done'), summary: ImpactSummarySchema }),
  z.object({ status: z.literal('failed'), code: z.string() }),
]);
export type ImpactView = z.infer<typeof ImpactViewSchema>;

/** GET /api/rules/drafts/[id]: only what the screen reads (the draft's status, whether it is behind the rules, the impact). */
export const DraftState = z.object({
  draft: z.object({ id: z.number().int(), status: z.string() }),
  now: z.object({ stale: z.boolean() }).nullable(),
  impact: ImpactViewSchema,
});
export type DraftState = z.infer<typeof DraftState>;

/** POST /api/rules/drafts/[id]/apply. */
export const ApplyResult = z.object({ changeSetId: z.number().int(), rulesVersion: z.number().int(), backup: z.string().nullable() });
export type ApplyResult = z.infer<typeof ApplyResult>;
