import { afterEach, describe, expect, it } from 'vitest';
import { nowIso } from '@/lib/db/time';

const prevTz = process.env.PDP_TIMEZONE;
afterEach(() => {
  if (prevTz === undefined) delete process.env.PDP_TIMEZONE;
  else process.env.PDP_TIMEZONE = prevTz;
});

describe('nowIso (Python db.now_iso: local naive time, seconds)', () => {
  it('has the exact shape YYYY-MM-DDTHH:MM:SS: no fraction, no Z, no offset', () => {
    delete process.env.PDP_TIMEZONE;
    expect(nowIso()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  });

  it('uses the process local time and truncates milliseconds like isoformat(timespec="seconds")', () => {
    delete process.env.PDP_TIMEZONE;
    expect(nowIso(new Date(2026, 10, 30, 9, 5, 7, 999))).toBe('2026-11-30T09:05:07');
    expect(nowIso(new Date(2026, 0, 2, 0, 0, 0, 0))).toBe('2026-01-02T00:00:00');
  });

  it('PDP_TIMEZONE overrides the zone', () => {
    const instant = new Date(Date.UTC(2026, 10, 30, 2, 0, 0, 500));
    process.env.PDP_TIMEZONE = 'Asia/Ho_Chi_Minh';
    expect(nowIso(instant)).toBe('2026-11-30T09:00:00');
    process.env.PDP_TIMEZONE = 'America/New_York';
    expect(nowIso(instant)).toBe('2026-11-29T21:00:00');
  });

  it('writes midnight as 00, never 24', () => {
    process.env.PDP_TIMEZONE = 'Asia/Ho_Chi_Minh';
    expect(nowIso(new Date(Date.UTC(2026, 10, 29, 17, 0, 0)))).toBe('2026-11-30T00:00:00');
  });

  it('an invalid PDP_TIMEZONE fails loudly instead of silently using another zone', () => {
    process.env.PDP_TIMEZONE = 'Mars/Olympus';
    expect(() => nowIso()).toThrow(/PDP_TIMEZONE/);
  });

  it('blank PDP_TIMEZONE means local time', () => {
    process.env.PDP_TIMEZONE = '  ';
    expect(nowIso(new Date(2026, 10, 30, 1, 2, 3))).toBe('2026-11-30T01:02:03');
  });
});
