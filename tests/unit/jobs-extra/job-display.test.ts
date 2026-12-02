import { describe, expect, it } from 'vitest';
import { handleOf, jobTypeKey } from '@/lib/ui/job-display';

describe('job-display', () => {
  it('maps a job type to its message key and an unknown or inherited one to null', () => {
    expect(jobTypeKey('scan')).toBe('scan');
    expect(jobTypeKey('check-access')).toBe('checkAccess');
    expect(jobTypeKey('noop')).toBeNull();
    expect(jobTypeKey('toString')).toBeNull();
  });

  it('reads payload.handle only when it is a string', () => {
    expect(handleOf({ handle: 'xmas' })).toBe('xmas');
    for (const payload of [null, undefined, 'xmas', [], {}, { handle: 3 }]) expect(handleOf(payload)).toBeNull();
  });
});
