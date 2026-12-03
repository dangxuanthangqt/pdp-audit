// The background job types of phase 05 and their payloads, validated at the API boundary (POST /api/jobs) and again
// by the worker (the payload comes back from the jobs table). Payloads are normalised (defaults filled in), so two
// requests for the same work produce the same JSON and the queue can refuse the duplicate.
// Imports only zod and the handle check: the web route uses this module.

import { z } from 'zod';
import { isValidHandle } from '@/lib/fetch/storefront';

export const PHASE05_JOB_TYPES = ['catalog', 'scan', 'check', 'season', 'holidays', 'check-access', 'odoo-load', 'rules-impact', 'members'] as const;
export type Phase05JobType = (typeof PHASE05_JOB_TYPES)[number];

/** A Shopify handle as it may enter through an API (letters, digits, "_" and "-"; no "/", "%", "." or spaces). */
export const Handle = z.string().refine(isValidHandle, { message: 'not a valid handle (letters, digits, "_" and "-" only)' });
const Only = z.enum(['price', 'name', 'desc']);

export const CatalogPayload = z.strictObject({ collectionsOnly: z.boolean().default(false) });
export const ScanPayload = z.strictObject({
  handle: Handle,
  /** Skip the PDP pages (no Flash Sale detection), Python `--no-pdp`. */
  fetchPdp: z.boolean().default(true),
  only: Only.nullable().default(null),
});
/** Only the product list of one collection (no PDP, no checks): the grid from Constructor, the product data from the local catalog. */
export const MembersPayload = z.strictObject({ handle: Handle, gridId: Handle.nullable().default(null) });
export const CheckPayload = z.strictObject({ handle: Handle, only: Only.nullable().default(null) });
export const SeasonPayload = z.strictObject({ occasion: z.string().min(1).max(100) });
export const EmptyPayload = z.strictObject({});
export const OdooUploadRef = z.strictObject({
  storedPath: z.string().min(1).max(500), originalName: z.string().min(1).max(255), uploadedAt: z.string().min(1).max(40),
});
/** Worker side: an upload to judge and load, or (no upload) a load of the current export, forced or not. */
export const OdooLoadPayload = z.strictObject({ force: z.boolean().default(false), upload: OdooUploadRef.nullable().default(null) });

/** Worker side only: how a rules draft would change the checked products (rule editing plan, phase 03). Not in JobRequest. */
export const RulesImpactPayload = z.strictObject({ draftId: z.number().int().positive() });

export const WORKER_PAYLOADS = {
  catalog: CatalogPayload, scan: ScanPayload, check: CheckPayload, season: SeasonPayload, holidays: EmptyPayload,
  'check-access': EmptyPayload, 'odoo-load': OdooLoadPayload, 'rules-impact': RulesImpactPayload, members: MembersPayload,
} as const satisfies Record<Phase05JobType, z.ZodType>;

/**
 * What POST /api/jobs accepts. `odoo-load` only as a reload of the current export: an upload is enqueued by the upload
 * route alone, so a request can never point the worker at a file of its choosing. `rules-impact` is not here at all: the
 * draft routes queue it.
 */
export const JobRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('catalog'), payload: CatalogPayload.default({ collectionsOnly: false }) }),
  z.strictObject({ type: z.literal('scan'), payload: ScanPayload }),
  z.strictObject({ type: z.literal('check'), payload: CheckPayload }),
  z.strictObject({ type: z.literal('members'), payload: MembersPayload }),
  z.strictObject({ type: z.literal('season'), payload: SeasonPayload }),
  z.strictObject({ type: z.literal('holidays'), payload: EmptyPayload.default({}) }),
  z.strictObject({ type: z.literal('check-access'), payload: EmptyPayload.default({}) }),
  z.strictObject({ type: z.literal('odoo-load'), payload: z.strictObject({ force: z.boolean().default(false) }).default({ force: false }) }),
]);
export type JobRequest = z.output<typeof JobRequest>;

/** Job types that run the checks: refused while a rule file is invalid (decision W4). */
export const CHECKING_JOB_TYPES: ReadonlySet<string> = new Set(['scan', 'check', 'season']);

/** The payload of a job as the worker reads it back (a bad row fails the job with the validation message). */
export function workerPayload<T extends Phase05JobType>(type: T, payload: unknown): z.output<(typeof WORKER_PAYLOADS)[T]> {
  const r = WORKER_PAYLOADS[type].safeParse(type === 'scan' ? withoutRemovedScanKeys(payload ?? {}) : payload ?? {});
  if (!r.success) throw new Error(`Invalid ${type} job payload: ${r.error.issues.map((i) => `${i.path.join('.') || '(payload)'}: ${i.message}`).join('; ')}`);
  return r.data as z.output<(typeof WORKER_PAYLOADS)[T]>;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A scan payload queued before offline scans were removed, without the two keys at their old defaults (`offline: false`, `gridId: null`). */
export function stripRemovedScanKeys(payload: unknown): unknown {
  if (!isRecord(payload)) return payload;
  const rest = { ...payload };
  if (rest.offline === false) delete rest.offline;
  if (rest.gridId === null) delete rest.gridId;
  return rest;
}

/**
 * What the worker reads of such a job: an online one runs as usual; an offline one fails here rather than run online while
 * lovepop.com may be blocking the tool.
 */
function withoutRemovedScanKeys(payload: unknown): unknown {
  if (isRecord(payload) && payload.offline === true) throw new Error('Offline scans were removed: run the check again.');
  const rest = stripRemovedScanKeys(payload);
  if (isRecord(rest)) delete rest.gridId;
  return rest;
}
