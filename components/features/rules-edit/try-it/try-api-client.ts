// The browser side of POST /api/rules/try/<unit> (app/api/rules/try/[unit]/route.ts): the three answers as zod schemas, so a shape
// that drifts is an error on screen and in tests/unit/rules-edit/try/try-api.test.ts, never a half-filled result. Read only.

import { z } from 'zod';
import { call, parsed } from '../review/draft-api-client';

const Refreshed = z.string().nullable();

export const SeasonTryAnswer = z.object({
  matched: z.array(z.object({ handle: z.string(), title: z.string() })),
  total: z.number().int(),
  alsoClaimedBy: z.record(z.string(), z.array(z.string())),
  collectionsRefreshedAt: Refreshed,
});
export const ChildrenTryAnswer = z.object({
  unknownHandles: z.array(z.object({ parent: z.string(), handle: z.string() })),
  unknownParents: z.array(z.string()),
  checked: z.number().int(),
  ok: z.boolean(),
  collectionsRefreshedAt: Refreshed,
});
export const OdooTryAnswer = z.object({
  file: z.object({ name: z.string(), modifiedAt: z.string() }).nullable(),
  readable: z.boolean(),
  missingRequired: z.array(z.string()),
  notFoundHeaders: z.array(z.object({ field: z.string(), header: z.string() })),
  ok: z.boolean(),
});
export type SeasonTryAnswer = z.infer<typeof SeasonTryAnswer>;
export type ChildrenTryAnswer = z.infer<typeof ChildrenTryAnswer>;
export type OdooTryAnswer = z.infer<typeof OdooTryAnswer>;

export type TrySend<A> = (body: unknown, signal: AbortSignal) => Promise<A>;

/** One sender per group: the unit name is the route's, the schema is the answer's. */
export const tryer = <A>(unit: 'seasons' | 'collection-children' | 'odoo-columns', schema: z.ZodType<A>): TrySend<A> =>
  async (body, signal) => parsed(schema, await call(`/api/rules/try/${unit}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal }));

export const trySeasons = tryer('seasons', SeasonTryAnswer);
export const tryChildren = tryer('collection-children', ChildrenTryAnswer);
export const tryOdoo = tryer('odoo-columns', OdooTryAnswer);
