// What the draft routes say when the backup before an import or undo fails: a fixed sentence and the code (the screen
// maps the code to its own text), never the local path of the backup or the disk error; the detail goes to the server log.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/lib/jobs/request-guards';
import { BackupFailed } from '@/lib/migrate/backup';
import { mapDraftErrors } from '@/lib/rules/edit/draft-api-boundary';
import { RuleDraftError } from '@/lib/rules/edit/rule-draft-errors';

const PATH_DETAIL = 'VACUUM INTO /Users/dev/Desktop/data/backups/before-rules-change-1.db failed: disk full';

async function caught(run: () => unknown): Promise<HttpError> {
  try {
    await mapDraftErrors(async () => run());
  } catch (err) {
    if (err instanceof HttpError) return err;
    throw err;
  }
  throw new Error('expected HttpError');
}

afterEach(() => vi.restoreAllMocks());

describe('BACKUP_FAILED at the route boundary', () => {
  it.each([
    ['a RuleDraftError from the apply service', () => new RuleDraftError('BACKUP_FAILED', `the backup before the change failed, nothing was changed: ${PATH_DETAIL}`)],
    ['a BackupFailed that was not wrapped', () => new BackupFailed(PATH_DETAIL)],
  ])('%s: 500, a fixed sentence plus the code, no path; the detail is logged', async (_name, make) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = await caught(() => { throw make(); });
    expect(err.status).toBe(500);
    expect(err.extra).toEqual({ code: 'BACKUP_FAILED' });
    expect(err.message).toBe('The backup before the change failed, so nothing was changed.');
    expect(JSON.stringify([err.message, err.extra])).not.toMatch(/Users|VACUUM|disk full|\.db/);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('BACKUP_FAILED'), expect.stringContaining(PATH_DETAIL));
  });
});
