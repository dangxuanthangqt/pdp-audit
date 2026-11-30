// Deliberate deviation (user decision 2, docs/decisions/python-deviations.md): the dashboard / season panel only READ the
// holiday cache; refreshing it is the `holidays` job. A page render never calls a holiday source and never writes
// `holidays` / meta. The panel says when the cache is stale with Python's rule (never fetched, fetched
// calendar_max_age_days = 7 or more days ago, or a needed year missing) so the page can offer the job.
import { describe, expect, it } from 'vitest';
import { nowIso } from '@/lib/db/time';
import { RuleProvider } from '@/lib/season/holiday-providers';
import { calendarStale } from '@/lib/season/holidays';
import { panel } from '@/lib/season/panel';
import { dashboard } from '@/lib/views/dashboard';
import { getMeta, openMemoryDb, scalar, setMeta } from '../../helpers/memory-db';

process.env.PDP_HOLIDAYS_OFFLINE = '1'; // if the panel did fetch, it would at least stay off the network
const TODAY = '2026-11-12';
const opts = { doneKeys: new Set<string>(), skuOf: {} };
const daysAgo = (n: number) => nowIso(new Date(Date.now() - n * 86_400_000));

function cached(fetchedAt: string, years = [2025, 2026, 2027]) {
  const h = openMemoryDb();
  for (const y of years) {
    h.sqlite.prepare("INSERT INTO holidays(occasion, name, year, start_date, end_date, source, fetched_at) VALUES ('Christmas', 'Christmas', ?, ?, ?, 'calendar rules', ?)")
      .run(y, `${y}-12-25`, `${y}-12-25`, fetchedAt);
  }
  setMeta(h, 'holidays_fetched_at', fetchedAt);
  return h;
}

describe('season panel reads the holiday cache only', () => {
  it('an empty cache: nothing fetched, nothing written, the panel says the calendar is stale', async () => {
    const h = openMemoryDb();
    const p = await panel(h, TODAY, opts);
    expect(getMeta(h, 'holidays_fetched_at')).toBeNull();
    expect(scalar(h, 'SELECT COUNT(*) FROM holidays')).toBe(0);
    expect(p.calendar_stale).toBe(true);
    expect(p.rows).toEqual([]);
  });

  it('a cache fetched yesterday with every needed year is fresh; 7 days old or a missing year is stale', async () => {
    expect((await panel(cached(daysAgo(1)), TODAY, opts)).calendar_stale).toBe(false);
    expect((await panel(cached(daysAgo(7)), TODAY, opts)).calendar_stale).toBe(true);
    expect((await panel(cached(daysAgo(1), [2025, 2026]), TODAY, opts)).calendar_stale).toBe(true);
    const at = daysAgo(30);
    const stale = cached(at);
    await panel(stale, TODAY, opts);
    expect(getMeta(stale, 'holidays_fetched_at')).toBe(at); // untouched: no refresh during a render
  });

  it('the dashboard read model never refreshes the calendar either', async () => {
    const h = openMemoryDb();
    const d = await dashboard(h, { today: TODAY });
    expect(d.seasons.calendar_stale).toBe(true);
    expect(getMeta(h, 'holidays_fetched_at')).toBeNull();
  });

  it('calendarStale is the rule the holidays job and the panel share', () => {
    expect(calendarStale(openMemoryDb(), TODAY, {})).toBe(true);
    expect(calendarStale(cached(daysAgo(6)), TODAY, {})).toBe(false);
    expect(calendarStale(cached(daysAgo(3)), TODAY, { calendar_max_age_days: 2 })).toBe(true);
  });

  it('a caller that passes providers explicitly still refreshes a stale calendar (Python ensure_calendar)', async () => {
    const h = openMemoryDb();
    const p = await panel(h, TODAY, { ...opts, providers: [new RuleProvider()] });
    expect(getMeta(h, 'holidays_fetched_at')).not.toBeNull();
    expect(p.calendar_stale).toBe(false);
  });
});
