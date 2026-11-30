import fs from 'node:fs/promises';
import { desc } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { jobs } from '@/lib/db/schema/jobs';
import { odooImports } from '@/lib/db/schema/odoo';
import { rateLimitLogPath } from '@/lib/fetch/fetch-config';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import { parseRateLimitLog, type RateLimitEntry } from './rate-limit-log';

export interface JobItem {
  id: number;
  type: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  progress_current: number;
  progress_total: number | null;
  progress_message: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  error: string | null;
  /** The finished job's result JSON (shown through lib/ui/job-result.ts). */
  result: unknown;
}

export interface OdooImportItem {
  id: number;
  original_name: string | null;
  export_date: string | null;
  uploaded_at: string;
  row_count: number | null;
  active_online_count: number | null;
  warnings: string[];
  status: 'valid' | 'rejected';
  loaded_at: string | null;
}

export interface SourcesData {
  jobs: JobItem[];
  imports: OdooImportItem[];
  rateLimits: RateLimitEntry[];
  rateLimitTotal: number;
}

const JOB_LIMIT = 50;
const IMPORT_LIMIT = 10;

/** The 429 evidence log: newest first (at most `limit` entries) and the total. Missing file = no 429 so far. */
export async function readRateLimits(limit?: number) {
  return parseRateLimitLog(await readRateLimitLog(), limit);
}

/** Bytes read from the end of the 429 log for the newest entry (an entry is one short line). */
const TAIL_BYTES = 16 * 1024;

/**
 * The newest 429 of the log, reading only its end: the banner asks on every page and the log only grows. Null when
 * nothing was logged yet.
 */
export async function readLatestRateLimit(): Promise<RateLimitEntry | null> {
  let file: fs.FileHandle;
  try {
    file = await fs.open(rateLimitLogPath(), 'r');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; // no 429 so far
    throw error;
  }
  try {
    const { size } = await file.stat();
    const start = Math.max(0, size - TAIL_BYTES);
    const buf = Buffer.alloc(size - start);
    await file.read(buf, 0, buf.length, start);
    const text = buf.toString('utf8');
    return parseRateLimitLog(start > 0 ? text.slice(text.indexOf('\n') + 1) : text, 1).entries[0] ?? null; // drop a cut first line
  } finally {
    await file.close();
  }
}

async function readRateLimitLog(): Promise<string> {
  try {
    return await fs.readFile(rateLimitLogPath(), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return ''; // no 429 so far
    throw error;
  }
}

/**
 * Job history (queue table), Odoo upload history with the validation result, and the 429 evidence log. These are plain
 * reads of tables and a file the app already owns (no read model involved), so this loader is real in pass A.
 */
export async function loadSources(): Promise<Loaded<SourcesData>> {
  return guarded(async () => {
    const db = getDb();
    const jobRows = db.select().from(jobs).orderBy(desc(jobs.id)).limit(JOB_LIMIT).all();
    const importRows = db.select().from(odooImports).orderBy(desc(odooImports.id)).limit(IMPORT_LIMIT).all();
    const log = await readRateLimits();
    return ok({
      jobs: jobRows.map((j) => ({
        id: j.id, type: j.type, status: j.status, progress_current: j.progressCurrent, progress_total: j.progressTotal,
        progress_message: j.progressMessage, created_at: j.createdAt, started_at: j.startedAt, finished_at: j.finishedAt, error: j.error, result: j.result ?? null,
      })),
      imports: importRows.map((i) => ({
        id: i.id, original_name: i.originalName, export_date: i.exportDate, uploaded_at: i.uploadedAt, row_count: i.rowCount,
        active_online_count: i.activeOnlineCount, warnings: i.warnings ?? [], status: i.status, loaded_at: i.loadedAt,
      })),
      rateLimits: log.entries,
      rateLimitTotal: log.total,
    });
  });
}
