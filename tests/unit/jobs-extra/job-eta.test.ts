import { afterEach, describe, expect, it } from 'vitest';
import { elapsedSeconds, etaSeconds, serverFrameNowMs, speedPerMin, type JobTiming } from '@/lib/ui/job-eta';

// started_at is a local naive timestamp (lib/db/time.ts); build "now" the same way so the test is timezone-independent.
const STARTED = '2026-12-03T10:00:00';
const at = (seconds: number): number => new Date(STARTED).getTime() + seconds * 1000;
const job = (over: Partial<JobTiming> = {}): JobTiming => ({ started_at: STARTED, progress_current: 120, progress_total: 600, ...over });

describe('elapsedSeconds', () => {
  it('counts whole seconds since started_at', () => {
    expect(elapsedSeconds(STARTED, at(90))).toBe(90);
  });

  it.each([[null], [''], ['not a date']])('is null for the unusable start %j', (startedAt) => {
    expect(elapsedSeconds(startedAt, at(90))).toBeNull();
  });

  it('never goes negative when the clocks disagree', () => {
    expect(elapsedSeconds(STARTED, at(-5))).toBe(0);
  });
});

describe('speedPerMin', () => {
  it('is items per minute since the start', () => {
    expect(speedPerMin(job(), at(240))).toBe(30); // 120 items in 4 minutes
  });

  it.each([
    ['nothing done yet', job({ progress_current: 0 })],
    ['no start time', job({ started_at: null })],
    ['an unreadable start time', job({ started_at: 'soon' })],
  ])('is null with %s', (_label, j) => {
    expect(speedPerMin(j, at(240))).toBeNull();
  });

  it('is null when no time has passed', () => {
    expect(speedPerMin(job(), at(0))).toBeNull();
  });
});

describe('etaSeconds', () => {
  it('projects the remaining items at the speed so far', () => {
    expect(etaSeconds(job(), at(240))).toBe(960); // 480 left at 30/min
  });

  it('is 0 once the count reached the total', () => {
    expect(etaSeconds(job({ progress_current: 600 }), at(1200))).toBe(0);
    expect(etaSeconds(job({ progress_current: 650 }), at(1200))).toBe(0);
  });

  it.each([
    ['no total', job({ progress_total: null })],
    ['a zero total', job({ progress_total: 0 })],
    ['nothing done yet', job({ progress_current: 0 })],
    ['no start time', job({ started_at: null })],
  ])('is null with %s', (_label, j) => {
    expect(etaSeconds(j, at(240))).toBeNull();
  });
});

describe('serverFrameNowMs: the clock the server writes started_at in, not the browser clock', () => {
  const realTz = process.env.TZ;
  afterEach(() => {
    if (realTz === undefined) delete process.env.TZ;
    else process.env.TZ = realTz;
  });

  // The server (PDP_TIMEZONE) is at +07:00: it wrote started_at 17:00 and says it is 17:10 now. The browser is at UTC and its
  // clock reads 10:10Z, so comparing the naive 17:00 with the browser clock gives a negative age (clamped to 0).
  it('gives the right elapsed, speed and ETA for a server frame offset from the browser time zone', () => {
    process.env.TZ = 'UTC';
    const startedAt = '2026-12-03T17:00:00';
    const browserNow = Date.UTC(2026, 11, 3, 10, 10, 0);
    expect(elapsedSeconds(startedAt, browserNow)).toBe(0); // the old, wrong comparison

    const nowMs = serverFrameNowMs('2026-12-03T17:10:00', browserNow, browserNow);
    const j = job({ started_at: startedAt, progress_current: 120, progress_total: 600 });
    expect(elapsedSeconds(startedAt, nowMs)).toBe(600);
    expect(speedPerMin(j, nowMs)).toBe(12);
    expect(etaSeconds(j, nowMs)).toBe(2400);
  });

  it('moves on with the browser clock after the answer arrived', () => {
    process.env.TZ = 'UTC';
    const arrived = Date.UTC(2026, 11, 3, 10, 10, 0);
    const later = serverFrameNowMs('2026-12-03T17:10:00', arrived, arrived + 45_000);
    expect(elapsedSeconds('2026-12-03T17:00:00', later)).toBe(645);
  });

  it.each([[undefined], [null], [''], ['soon']])('falls back to the browser clock when the server sent %j', (serverNow) => {
    expect(serverFrameNowMs(serverNow, 1_000, 5_000)).toBe(5_000);
  });
});
