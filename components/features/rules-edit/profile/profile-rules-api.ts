// The browser side of the unit forms' calls (profile and shared settings): check or send one unit to the draft route, and
// read which change set was the latest (for "the rules were just changed by set #N"). The fetch wrapper is the review
// client's (review/draft-api-client.ts): a refused call rejects with an ApiError whose `body.code` says why, an answer of
// another shape is an error too, never a half-filled screen.

import { z } from 'zod';
import { call, parsed } from '../review/draft-api-client';
import { CheckResult } from '../review/draft-api-types';

export interface UnitBody {
  unit: string;
  /** The profile; `null` deletes it. */
  value: unknown;
  baseVersion: number;
  check?: boolean;
}
export type CheckSend = (body: UnitBody & { check: true }, signal: AbortSignal) => Promise<CheckResult>;

/** Send one unit to be prepared: with `check: true` only checked, else kept as a draft to review. */
export async function postRuleUnit(body: UnitBody, signal?: AbortSignal): Promise<CheckResult> {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal };
  return parsed(CheckResult, await call('/api/rules/drafts', init));
}

export const checkRuleUnit: CheckSend = (body, signal) => postRuleUnit(body, signal);

const RulesAnswer = z.object({ rules: z.object({ lastChange: z.object({ id: z.number().int(), source: z.string(), at: z.string() }).nullable() }) });
export type LastChange = NonNullable<z.infer<typeof RulesAnswer>['rules']['lastChange']>;

/** The latest change set, or null when it could not be read (the banner then says it without the number). */
export async function getLastChange(): Promise<LastChange | null> {
  try {
    return parsed(RulesAnswer, await call('/api/rules', {})).rules.lastChange;
  } catch {
    return null;
  }
}
