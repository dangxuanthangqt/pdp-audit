// Offline scans were removed. A scan job queued before that still carries `offline` / `gridId`: an online one runs as usual,
// an offline one fails (never runs online while lovepop.com may be blocking), and a new request may not send either key.
import { describe, expect, it } from 'vitest';
import { JobRequest, workerPayload } from '@/lib/jobs/job-types';

describe('scan payload after the offline scan was removed', () => {
  it('reads a queued online scan with the old keys', () => {
    expect(workerPayload('scan', { handle: 'xmas', offline: false, gridId: null, fetchPdp: true, only: null }))
      .toEqual({ handle: 'xmas', fetchPdp: true, only: null });
  });

  it('fails a queued offline scan instead of running it online', () => {
    expect(() => workerPayload('scan', { handle: 'xmas', offline: true, gridId: null })).toThrow(/Offline scans were removed/);
  });

  it('refuses the old keys in a new request', () => {
    expect(JobRequest.safeParse({ type: 'scan', payload: { handle: 'xmas', offline: true } }).success).toBe(false);
    expect(JobRequest.safeParse({ type: 'scan', payload: { handle: 'xmas', gridId: 'x' } }).success).toBe(false);
  });
});
