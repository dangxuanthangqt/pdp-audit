// POST /api/odoo-values/ack {field, value, note?} → {acknowledged: 0 | 1}: a person on the Rules history page marks one
// new Odoo value as seen (lib/odoo-values/acknowledge-odoo-values.ts, `ack_source: app`). `field` is one of the tracked
// fields, `value` is taken exactly as the page listed it (1–200 characters, not trimmed), `note` is at most 200.
// `acknowledged: 0` is not an error: someone marked the value before, or no Odoo load has seen it. It is not a rule
// change: no change set, no backup, no check result moves. 400 for a bad body, 415 without JSON.

import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { acknowledgeOdooValues, ACK_NOTE_MAX } from '@/lib/odoo-values/acknowledge-odoo-values';
import { isTrackedOdooField, type TrackedOdooField } from '@/lib/odoo-values/tracked-odoo-fields';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { handle, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_VALUE = 200;
const Body = z.strictObject({
  field: z.string().refine(isTrackedOdooField, 'not a tracked Odoo field') as z.ZodType<TrackedOdooField>,
  value: z.string().min(1).max(MAX_VALUE),
  note: z.string().max(ACK_NOTE_MAX).optional(),
});

export const POST = handle('odoo-values-ack', async (request) => {
  const { field, value, note } = await readJson(request, Body);
  const done = acknowledgeOdooValues(getDbHandle(), { field, value }, { at: nowIso(), by: webActor(), source: 'app', note });
  return Response.json({ acknowledged: done.length });
});
