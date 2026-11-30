import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JOB_STATUSES as DB_JOB_STATUSES } from '@/lib/db/schema/jobs';
import { JOB_STATUSES } from '@/lib/domain/job-status';
import { fetchJobSnapshot, isTerminal, jobSnapshotSchema } from '@/lib/ui/job-snapshot';
import { Job } from '@/lib/views/types';

// A full jobs-table row exactly as the jobs API returns it (snake_case, the `Job` contract of lib/views/types.ts).
const jobRow = {
  id: 7, type: 'scan', status: 'running', payload: { handle: 'valentines-day' }, progress_current: 3, progress_total: 10,
  progress_message: 'Bước 3/6', created_at: '2026-11-30T10:00:00', started_at: '2026-11-30T10:00:01',
  heartbeat_at: '2026-11-30T10:00:05', finished_at: null, error: null, result: null,
};

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

afterEach(() => vi.unstubAllGlobals());

describe('job wire shape: one schema for contract, API and UI', () => {
  it('the contract Job accepts the row and the UI snapshot is derived from it', () => {
    expect(Job.parse(jobRow)).toEqual(jobRow);
    expect(Object.keys(jobSnapshotSchema.shape).sort()).toEqual(['error', 'id', 'progress_current', 'progress_message', 'progress_total', 'result', 'status']);
  });

  it('uses one JobStatus list: the db schema re-exports it, and the migration CHECK spells out the same values', () => {
    expect(DB_JOB_STATUSES).toBe(JOB_STATUSES);
    const sqlList = JOB_STATUSES.map((s) => `'${s}'`).join(', ');
    const migration = readFileSync(path.resolve(import.meta.dirname, '../../../lib/db/migrations/0000_init.sql'), 'utf8');
    expect(migration).toContain(`CONSTRAINT "ck_jobs_status" CHECK("jobs"."status" in (${sqlList}))`);
    expect(jobSnapshotSchema.shape.status.options).toEqual([...JOB_STATUSES]);
    expect(Job.shape.status.options).toEqual([...JOB_STATUSES]);
  });

  it('isTerminal is true for done and failed only', () => {
    expect(JOB_STATUSES.filter(isTerminal)).toEqual(['done', 'failed']);
  });

  it('default fetcher parses a real Job-shaped body, bare or wrapped, ignoring extra columns', async () => {
    const controller = new AbortController();
    respond(jobRow);
    const bare = await fetchJobSnapshot(7, controller.signal);
    expect(bare).toEqual({ id: 7, status: 'running', progress_current: 3, progress_total: 10, progress_message: 'Bước 3/6', error: null, result: jobRow.result });
    respond({ job: { ...jobRow, status: 'failed', error: 'lovepop.com trả về 429' } });
    const wrapped = await fetchJobSnapshot(7, controller.signal);
    expect(wrapped.status).toBe('failed');
    expect(wrapped.error).toBe('lovepop.com trả về 429');
  });

  it('accepts a null total (indeterminate) but never a missing progress field', async () => {
    const controller = new AbortController();
    respond({ ...jobRow, progress_total: null });
    expect((await fetchJobSnapshot(7, controller.signal)).progress_total).toBeNull();
    const noCurrent: Partial<typeof jobRow> = { ...jobRow };
    delete noCurrent.progress_current;
    respond(noCurrent);
    await expect(fetchJobSnapshot(7, controller.signal)).rejects.toThrow(/progress_current/);
  });

  it('rejects the old camelCase shape instead of showing a silent indeterminate bar', async () => {
    respond({ id: 7, status: 'running', progressCurrent: 3, progressTotal: 10, progressMessage: null, error: null });
    await expect(fetchJobSnapshot(7, new AbortController().signal)).rejects.toThrow();
  });

  it('rejects an unknown status and a non-OK response', async () => {
    respond({ ...jobRow, status: 'paused' });
    await expect(fetchJobSnapshot(7, new AbortController().signal)).rejects.toThrow();
    respond({ error: 'nope' }, 404);
    await expect(fetchJobSnapshot(7, new AbortController().signal)).rejects.toThrow(/404/);
  });
});
