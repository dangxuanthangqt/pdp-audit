// The one call the Odoo value block makes (app/api/odoo-values/ack/route.ts). A refusal or a lost connection rejects with the
// ApiError of components/features/shared/api-client.ts (its message is the server's own words, or an `errors.client` code).

import { z } from 'zod';
import { apiSend } from '@/components/features/shared/api-client';
import type { TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';

/** The note is at most this many characters: the same limit as `ACK_NOTE_MAX` of lib/odoo-values/acknowledge-odoo-values.ts (pinned by a test; that module reaches the database, so the browser cannot import it). */
export const ACK_NOTE_MAX = 200;

const Answer = z.object({ acknowledged: z.number().int().min(0).max(1) });

/** Mark one new value as seen. 0: someone had already marked it (not an error). */
export async function ackOdooValue(body: { field: TrackedOdooField; value: string; note?: string }): Promise<0 | 1> {
  return Answer.parse(await apiSend('/api/odoo-values/ack', body)).acknowledged as 0 | 1;
}
