// Browser side of the mutation API (route handlers of phases 05/06). Every endpoint the pages call is named here and
// nowhere else, so wiring or renaming a route is a one-file change. A rejected call carries a readable message; callers
// keep the user's input and show the message in a toast. A message this file words itself carries an `errors.client`
// code (ClientError), translated by useErrorText; `message` is its default-locale text. The API's own words are data.

import { z } from 'zod';
import { ClientError, clientErrorText, type ClientErrorCode, type ClientErrorValues } from '@/lib/ui/client-error';
import { JOBS_CHANGED_EVENT } from '@/lib/ui/jobs-ahead';

export class ApiError extends ClientError {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
    code: ClientErrorCode | null = null,
    values: ClientErrorValues = {},
  ) {
    super(message, code, values);
    this.name = 'ApiError';
  }
}

/** An ApiError worded by the client (`errors.client.<code>`), not by the API. */
const clientApiError = (code: ClientErrorCode, status: number, body: unknown, values: ClientErrorValues = {}): ApiError =>
  new ApiError(clientErrorText(code, values), status, body, code, values);

const ErrorBody = z.object({ error: z.string().optional(), detail: z.string().optional(), message: z.string().optional() });

/** The message the API sent (`{error}`, `{detail}` or `{message}`), if any. */
function messageOf(body: unknown): string | undefined {
  const parsed = ErrorBody.safeParse(body);
  return parsed.success ? (parsed.data.error ?? parsed.data.detail ?? parsed.data.message) : undefined;
}

async function readBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null; // empty or non-JSON body
  }
}

/** The ApiError of a non-2xx answer, with the message the API sent (`{error}`), else the status. */
async function errorFromResponse(res: Response): Promise<ApiError> {
  const body = await readBody(res);
  const sent = messageOf(body);
  return sent !== undefined ? new ApiError(sent, res.status, body) : clientApiError('httpStatus', res.status, body, { status: String(res.status) });
}

/** fetch() whose network failure is an ApiError with a readable message. */
async function reach(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw clientApiError('network', 0, null);
  }
}

/** GET a file (Excel export): the response when it is 2xx, else an ApiError with the API's message. */
export async function apiGetFile(url: string): Promise<Response> {
  const res = await reach(url, { cache: 'no-store' });
  if (!res.ok) throw await errorFromResponse(res);
  return res;
}

/** Send JSON (or a FormData) and return the parsed body. Network failure and non-2xx both reject with an ApiError. */
export async function apiSend(url: string, body: unknown, method: 'POST' | 'PUT' | 'DELETE' = 'POST'): Promise<unknown> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await reach(url, { method, headers: isForm ? undefined : { 'content-type': 'application/json' }, body: isForm ? body : JSON.stringify(body ?? {}) });
  if (!res.ok) throw await errorFromResponse(res);
  return readBody(res);
}

/** GET a JSON read route and return the parsed body. Network failure and non-2xx both reject with an ApiError. */
export async function apiGet(url: string): Promise<unknown> {
  const res = await reach(url, { cache: 'no-store' });
  if (!res.ok) throw await errorFromResponse(res);
  return readBody(res);
}

export const API = {
  reviews: '/api/reviews',
  reviewsBulk: '/api/reviews/bulk',
  signoffs: '/api/signoffs',
  doneAllPass: (handle: string) => `/api/collections/${encodeURIComponent(handle)}/done-all-pass`,
  jobs: '/api/jobs',
  odooUpload: '/api/sources/odoo/upload',
  rateLimitLog: '/api/sources/rate-limit-log',
  export: '/api/export',
  backup: '/api/backup',
  imagePrepare: '/api/image-check/prepare',
  imageImport: '/api/image-check/import',
  imageStatus: '/api/image-check/status',
  imageFeedback: '/api/image-check/feedback',
} as const;

// ---- reviews and sign-offs (body shapes: tests/helpers/contracts/web-contract.ts)

export interface ReviewChange {
  /** '' clears the review status. */
  review_status?: string;
  note?: string;
  rule_wrong?: boolean;
}
export interface RowRef {
  key: string;
  handle: string;
  item: string;
}

export const saveReview = (row: RowRef, change: ReviewChange) => apiSend(API.reviews, { ...row, ...change });
export const saveBulkReview = (rows: readonly RowRef[], review_status: string) => apiSend(API.reviewsBulk, { rows, review_status });
const DoneResult = z.object({ done: z.number().int(), skipped: z.array(z.string()).default([]) });
/** Mark products Done. `skipped`: handles the server no longer has (removed from the catalog since the page loaded). */
export async function markDone(handles: readonly string[], note?: string): Promise<z.infer<typeof DoneResult>> {
  const body = await apiSend(API.signoffs, { action: 'done', handles, ...(note ? { note } : {}) });
  const parsed = DoneResult.safeParse(body);
  if (!parsed.success) throw clientApiError('badDoneResult', 200, body);
  return parsed.data;
}
export const undoDone = (key: string, handle: string) => apiSend(API.signoffs, { action: 'undo', key, handle });
export const saveSignoffNote = (key: string, note: string) => apiSend(API.signoffs, { action: 'note', key, note });

const DoneAllPassResult = z.object({ done: z.number().int() });
export async function doneAllPass(handle: string): Promise<number> {
  const body = await apiSend(API.doneAllPass(handle), {});
  const parsed = DoneAllPassResult.safeParse(body);
  if (!parsed.success) throw clientApiError('badDoneAllPassResult', 200, body);
  return parsed.data.done;
}

// ---- jobs (phase 05: POST /api/jobs {type, payload} -> the job, bare or under `job`)

export type JobType = 'catalog' | 'scan' | 'season' | 'holidays' | 'check-access' | 'members' | 'image-prepare' | 'image-import';

const JobRef = z.union([z.object({ id: z.number().int() }), z.object({ job: z.object({ id: z.number().int() }) }), z.object({ job_id: z.number().int() })]);

/** The id of the job named by an API body (`{id}`, `{job: {id}}` or `{job_id}`), or null when the body names none. */
export function jobIdFrom(body: unknown): number | null {
  const parsed = JobRef.safeParse(body);
  if (!parsed.success) return null;
  const ref = parsed.data;
  return 'job' in ref ? ref.job.id : 'job_id' in ref ? ref.job_id : ref.id;
}

/** Result of asking for a job: `existing` = the server refused a duplicate and named the job that already runs. */
export interface JobTicket {
  id: number;
  existing: boolean;
}

/** The image-check jobs have their own routes (the body is the payload itself); every other job goes through POST /api/jobs. */
async function sendJobRequest(type: JobType, payload: Record<string, unknown>): Promise<unknown> {
  if (type === 'image-prepare') return apiSend(API.imagePrepare, payload);
  if (type === 'image-import') return apiSend(API.imageImport, payload);
  return apiSend(API.jobs, { type, payload });
}

export async function createJob(type: JobType, payload: Record<string, unknown> = {}): Promise<JobTicket> {
  try {
    const body = await sendJobRequest(type, payload);
    const id = jobIdFrom(body);
    if (id === null) throw clientApiError('noJobId', 200, body);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(JOBS_CHANGED_EVENT));
    return { id, existing: false };
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      const id = jobIdFrom(error.body);
      if (id !== null) return { id, existing: true };
    }
    throw error;
  }
}

// ---- image check (docs/image-check/README.md): both jobs answer 202 {job}, or 409 {error, job} for the same job already running

export interface ImagePreparePayload {
  collection: string;
  bubbles: boolean;
  onlyChanged: boolean;
  sentiment: 'all' | 'only' | 'exclude';
  limit: number | null;
}
/** Queue `image-prepare`: writes ai-queue/<collection>/ for Claude Code's /check-images. */
export const prepareImageCheck = (payload: ImagePreparePayload) => createJob('image-prepare', { ...payload });
/** Queue `image-import` for the results of a batch (`file` absent = every results file, all or none). */
export const importImageResults = (batch: string, file?: string) => createJob('image-import', file ? { batch, file } : { batch });

// ---- backup (phase 06: POST /api/backup -> {ok, file, bytes, integrity, removed})

const BackupResult = z.object({ file: z.string(), bytes: z.number(), integrity: z.string().optional(), removed: z.number().optional() });
export type BackupResult = z.infer<typeof BackupResult>;

export async function createBackup(): Promise<BackupResult> {
  const body = await apiSend(API.backup, {});
  const parsed = BackupResult.safeParse(body);
  if (!parsed.success) throw clientApiError('badBackupResult', 200, body);
  return parsed.data;
}
