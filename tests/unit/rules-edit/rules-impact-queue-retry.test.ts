// Queueing the impact job of a new draft: a refusal of the queue (a busy database) is retried a few times with a short
// pause; when every try fails the request still succeeds and the draft is left for the read of the draft to queue again.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { getDbHandle } from '@/lib/db/client';
import { queueImpactJobSafely } from '@/lib/rules/edit/impact-job-queue';
import { cardWith, ctx, json, setup } from './rules-drafts-api-fixtures';

vi.mock('@/lib/jobs/enqueue', async (orig) => {
  const real = await orig<typeof import('@/lib/jobs/enqueue')>();
  return { ...real, enqueueUnique: vi.fn(real.enqueueUnique) };
});

const busy = () => {
  throw new Error('SQLITE_BUSY: database is locked');
};
const jobs = () => getDbHandle().sqlite.prepare("select id from jobs where type='rules-impact'").all();
const make = async () => ((await (await draftsPost(json('/api/rules/drafts', { unit: cardWith('floral').unit, value: cardWith('floral').value }), ctx())).json()) as { draftId: number }).draftId;

afterEach(() => vi.mocked(enqueueUnique).mockClear());

describe('queueImpactJobSafely', () => {
  it('retries a refusal and queues the job on the next try', async () => {
    setup();
    const id = await make();
    getDbHandle().sqlite.prepare("delete from jobs where type='rules-impact'").run();
    vi.mocked(enqueueUnique).mockClear();
    vi.mocked(enqueueUnique).mockImplementationOnce(busy).mockImplementationOnce(busy);
    await queueImpactJobSafely(getDbHandle(), id);
    expect(vi.mocked(enqueueUnique)).toHaveBeenCalledTimes(3);
    expect(jobs()).toHaveLength(1);
  });

  it('after the last try it logs and returns (the draft is left without a job for the read to heal), never throws', async () => {
    setup();
    const id = await make();
    getDbHandle().sqlite.prepare("delete from jobs where type='rules-impact'").run();
    getDbHandle().sqlite.prepare('update rule_drafts set impact_job_id=null').run();
    vi.mocked(enqueueUnique).mockClear();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(enqueueUnique).mockImplementationOnce(busy).mockImplementationOnce(busy).mockImplementationOnce(busy);
    try {
      await expect(queueImpactJobSafely(getDbHandle(), id)).resolves.toBeUndefined();
      expect(vi.mocked(enqueueUnique)).toHaveBeenCalledTimes(3);
      expect(log).toHaveBeenCalled();
      expect(jobs()).toHaveLength(0);
    } finally {
      log.mockRestore();
    }
  });
});
