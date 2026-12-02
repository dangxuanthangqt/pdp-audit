// The browser side of the draft routes. The paths live here (components/features/shared/api-client.ts is shared and not
// touched by a page phase; gather them there when the edit screens of phases 05–08 add their own calls). A refused call
// rejects with an ApiError, whose `body.code` says why (apiErrorCode); an answer that does not have the expected shape is
// an error too, never a half-filled screen.

import type { z } from 'zod';
import { ApiError } from '@/components/features/shared/api-client';
import { clientErrorText } from '@/lib/ui/client-error';
import { ApplyResult, CheckResult, DraftState } from './draft-api-types';

const DRAFTS = '/api/rules/drafts';

/** One fetch of JSON: a refused call or a lost connection rejects with an ApiError (also used by the unit form's client, profile/profile-rules-api.ts). */
export async function call(url: string, init: RequestInit): Promise<unknown> {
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

/** The body as the schema says, or an ApiError: never a half-filled screen. */
export function parsed<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError(clientErrorText('unknown'), 200, body, 'unknown');
  return result.data;
}

/** The `code` a refused call carried (`DRAFT_BLOCKED`, `bad-type`, …), or null. */
export function apiErrorCode(error: unknown): string | null {
  const code = error instanceof ApiError ? (error.body as { code?: unknown } | null)?.code : undefined;
  return typeof code === 'string' ? code : null;
}

/** Send a rules file to be checked; a good one is kept as a draft on the server (nothing is written to the rules). */
export async function postRulesFile(file: File): Promise<CheckResult> {
  const form = new FormData();
  form.append('file', file);
  return parsed(CheckResult, await call(DRAFTS, { method: 'POST', body: form }));
}

/** The reverse of change set `id` as a draft to review. A refused undo (blocked, drifted, not possible) rejects with an ApiError whose body carries the code and the sets or units in the way. */
export async function postUndoOf(id: number): Promise<CheckResult> {
  return parsed(CheckResult, await call(DRAFTS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ undoOf: id }) }));
}

export async function getDraftState(id: number, signal?: AbortSignal): Promise<DraftState> {
  return parsed(DraftState, await call(`${DRAFTS}/${id}`, { signal }));
}

export async function applyDraft(id: number, reason: string): Promise<ApplyResult> {
  const body = await call(`${DRAFTS}/${id}/apply`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason }) });
  return parsed(ApplyResult, body);
}

/** Drop an open draft (and the server cancels its impact job). */
export async function discardDraft(id: number): Promise<void> {
  await call(`${DRAFTS}/${id}`, { method: 'DELETE' });
}

/**
 * Drop an open draft because the person is leaving the page: `keepalive` lets the request finish while the page closes.
 * Fire and forget (the server keeps only the last 20 drafts anyway).
 */
export function discardDraftOnLeave(id: number): void {
  void fetch(`${DRAFTS}/${id}`, { method: 'DELETE', keepalive: true }).catch(() => undefined);
}
