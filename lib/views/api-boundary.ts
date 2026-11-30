// HTTP boundary of the read-model and mutation routes of phase 06 (app/api/{collections,products,reviews,signoffs,
// season,export,rules,backup}): localhost-only + same-origin guard (lib/jobs/request-guards.ts, shared with the job
// routes), JSON bodies validated with Zod, route params validated (handles via isValidHandle), and one mapping from
// domain errors to status codes. Error bodies are `{error}` (components/features/shared/api-client.ts reads them).

import { z } from 'zod';
import { isValidHandle } from '@/lib/fetch/storefront';
import { jsonError, rejectCrossSite } from '@/lib/jobs/request-guards';
import { UntypedOdooNumberError } from '@/lib/signoff/snapshot';
import { InvalidReviewStatusError } from '@/lib/signoff/reviews';

export { jsonError };

const MAX_BODY_BYTES = 1024 * 1024;
/** Longest note accepted (review and Done notes). */
export const MAX_NOTE = 5000;

/** An HTTP answer raised from inside a handler. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'HttpError';
  }
}

/** A Shopify handle from a route param or body (letters, digits, "_", "-"). */
export const Handle = z.string().refine(isValidHandle, 'not a valid product or collection handle');
export const Note = z.string().max(MAX_NOTE, `notes are at most ${MAX_NOTE} characters`);

const issuesText = (e: z.ZodError): string => e.issues.map((i) => `${i.path.join('.') || '(body)'}: ${i.message}`).join('; ');

/** The JSON body of a mutation, validated. Requires a JSON content type (a cross-site form cannot send one). */
export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'Send the request body as application/json.');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large.');
  let body: unknown;
  try {
    body = JSON.parse(text || '{}');
  } catch {
    throw new HttpError(400, 'The request body is not JSON.');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, `Invalid request: ${issuesText(parsed.error)}`);
  return parsed.data;
}

/** A validated route param. */
export async function routeParam(ctx: { params: Promise<Record<string, string | undefined>> }, name: string, schema: z.ZodType<string> = Handle): Promise<string> {
  const v = (await ctx.params)[name];
  const parsed = schema.safeParse(v);
  if (!parsed.success) throw new HttpError(400, `Invalid ${name}: ${issuesText(parsed.error)}`);
  return parsed.data;
}

function errorResponse(err: unknown, label: string): Response {
  if (err instanceof HttpError) return jsonError(err.status, err.message, err.extra);
  if (err instanceof InvalidReviewStatusError) return jsonError(400, err.message);
  if (err instanceof UntypedOdooNumberError) return jsonError(409, err.message);
  console.error(`[${label}] failed:`, err);
  return jsonError(500, 'The request failed on the server; see the server log.');
}

type Ctx = { params: Promise<Record<string, string | undefined>> };

/** Wrap a handler: localhost / same-origin guard for every method, errors mapped to `{error}` responses. */
export function handle(label: string, fn: (request: Request, ctx: Ctx) => Promise<Response> | Response) {
  return async (request: Request, ctx: Ctx): Promise<Response> => {
    const refused = rejectCrossSite(request);
    if (refused) return refused;
    try {
      return await fn(request, ctx);
    } catch (err) {
      return errorResponse(err, label);
    }
  };
}
