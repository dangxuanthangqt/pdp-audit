// The two calls the catalog note editor makes (app/api/rules/catalog-notes/[ruleId]/route.ts). A refusal or a lost connection
// rejects with the ApiError of components/features/shared/api-client.ts.

import { apiSend } from '@/components/features/shared/api-client';
import type { Decision } from '@/lib/rules/decision-schema';

/** The note is at most this many characters: the same limit as `NOTE_MAX` of lib/rules/catalog-notes/catalog-note-schema.ts (pinned by a test). */
export const CATALOG_NOTE_MAX = 2000;

const url = (ruleId: string): string => `/api/rules/catalog-notes/${encodeURIComponent(ruleId)}`;

export async function saveCatalogNote(ruleId: string, body: { note: string; decision?: Decision }): Promise<void> {
  await apiSend(url(ruleId), body, 'PUT');
}

export async function deleteCatalogNote(ruleId: string): Promise<void> {
  await apiSend(url(ruleId), {}, 'DELETE');
}
