// The browser side of POST /api/rules/preview (app/api/rules/preview/route.ts): the answer as one zod schema, so a shape
// that drifts is an error on screen and in tests/unit/rules-preview/rules-preview-api.test.ts (which parses the real route),
// never a half-filled table. The fetch wrapper is the review client's: a refused call rejects with an ApiError.

import { z } from 'zod';
import { call, parsed } from '../review/draft-api-client';
import { IssueViewSchema } from '../review/draft-api-types';

const Result = z.object({ status: z.string(), reason: z.string() });
const PreviewRowSchema = z.object({ handle: z.string(), title: z.string().nullable(), item: z.string(), before: Result, after: Result });
/** `done`: handles of the sampled products signed off as Done (not re-checked by themselves after the change). */
const RowsAnswer = z.object({ rows: z.array(PreviewRowSchema), sampled: z.number().int(), total: z.number().int(), done: z.array(z.string()) });

/** The rows of the sample, or the issues of a value that does not hold together (nothing to run then). */
export const PreviewAnswer = z.union([RowsAnswer, z.object({ issues: z.array(IssueViewSchema) })]);
export type PreviewAnswer = z.infer<typeof PreviewAnswer>;
export type PreviewRowsAnswer = z.infer<typeof RowsAnswer>;
export type PreviewRow = z.infer<typeof PreviewRowSchema>;

export interface PreviewBody {
  unit: string;
  value: unknown;
  baseVersion: number;
}
export type PreviewSend = (body: PreviewBody, signal: AbortSignal) => Promise<PreviewAnswer>;

export const postPreview: PreviewSend = async (body, signal) => {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal };
  return parsed(PreviewAnswer, await call('/api/rules/preview', init));
};
