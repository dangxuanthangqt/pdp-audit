// The browser side of the profile form's calls: check or send one unit to the draft route, and read which change set was
// the latest (for "the rules were just changed by set #N"). The review components' client (review/draft-api-client.ts) is
// not touched by this page, so the small fetch wrapper is repeated here: a refused call rejects with an ApiError whose
// `body.code` says why, an answer of another shape is an error too, never a half-filled screen.

import { z } from 'zod';
import { ApiError } from '@/components/features/shared/api-client';
import { clientErrorText } from '@/lib/ui/client-error';
import { CheckResult } from '../review/draft-api-types';

export interface UnitBody {
  unit: string;
  /** The profile; `null` deletes it. */
  value: unknown;
  baseVersion: number;
  check?: boolean;
}
export type CheckSend = (body: UnitBody & { check: true }, signal: AbortSignal) => Promise<CheckResult>;

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', ...init });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(clientErrorText('network'), 0, null, 'network');
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) return body;
  const sent = (body as { error?: unknown } | null)?.error;
  if (typeof sent === 'string') throw new ApiError(sent, res.status, body);
  throw new ApiError(clientErrorText('httpStatus', { status: String(res.status) }), res.status, body, 'httpStatus', { status: String(res.status) });
}

function parsed<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError(clientErrorText('unknown'), 200, body, 'unknown');
  return result.data;
}

/** Send one unit to be prepared: with `check: true` only checked, else kept as a draft to review. */
export async function postRuleUnit(body: UnitBody, signal?: AbortSignal): Promise<CheckResult> {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal };
  return parsed(CheckResult, await fetchJson('/api/rules/drafts', init));
}

export const checkRuleUnit: CheckSend = (body, signal) => postRuleUnit(body, signal);

const RulesAnswer = z.object({ rules: z.object({ lastChange: z.object({ id: z.number().int(), source: z.string(), at: z.string() }).nullable() }) });
export type LastChange = NonNullable<z.infer<typeof RulesAnswer>['rules']['lastChange']>;

/** The latest change set, or null when it could not be read (the banner then says it without the number). */
export async function getLastChange(): Promise<LastChange | null> {
  try {
    return parsed(RulesAnswer, await fetchJson('/api/rules', {})).rules.lastChange;
  } catch {
    return null;
  }
}
