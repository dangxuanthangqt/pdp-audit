// Holiday calendar cache and the upcoming window (Python `holidays.py` refresh_calendar, calendar_years,
// ensure_calendar, best_rows, upcoming). Every provider's rows are cached in `holidays`; for each occasion and year the
// best-ranked source wins and disagreeing web sources are kept as a note. Undated occasions are listed, never guessed.

import { and, asc, eq, like, notLike, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { holidays as holidaysTable } from '@/lib/db/schema/meta';
import { nowIso } from '@/lib/db/time';
import type { Holiday, HolidayProvider, IsoDate, Upcoming } from '@/lib/domain/season';
import { FetchError } from '@/lib/fetch/http-errors';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { comparePyStr, pySorted } from '@/lib/py-compat/sorting';
import { loadSeasonsConfig, type SeasonsConfig } from '@/lib/rules/rule-sets';
import { getMeta, setMeta } from '@/lib/scan/meta';
import { addDays, daysBetween, yearOf } from './date-rules';
import { defaultProviders, RuleProvider, sourceRank } from './holiday-providers';
import { HolidaySourceError } from './holiday-source-error';

/** Errors a provider may raise for one year without stopping the others (Python FetchError, ValueError, KeyError, OSError). */
const isProviderError = (e: unknown): e is Error =>
  e instanceof FetchError || e instanceof HolidaySourceError || (e instanceof Error && 'code' in e && typeof e.code === 'string');

/** `refresh_calendar`: ask every provider for every year; a provider that fails keeps its previously cached rows. */
export async function refreshCalendar(
  h: DbHandle, years: number[], providers: HolidayProvider[] = defaultProviders(), cfg: SeasonsConfig = loadSeasonsConfig(),
): Promise<{ holidays: number; errors: string[]; fetched_at: string }> {
  const errors: string[] = [];
  const found: [number, Holiday][] = [];
  const ok: [string, number][] = [];
  for (const p of providers) {
    for (const y of years) {
      try {
        for (const hol of await p.holidays(y, cfg.occasions)) found.push([y, hol]);
        ok.push([p.name, y]);
      } catch (e) {
        if (!isProviderError(e)) throw e;
        errors.push(`${p.name} ${y}: ${e.message}`);
      }
    }
  }
  const now = nowIso();
  h.db.transaction((tx) => {
    for (const [name, y] of ok) { // replace what the successful providers returned before
      const ofYear = eq(holidaysTable.year, y);
      const s = holidaysTable.source;
      const where = name === RuleProvider.NAME
        ? and(ofYear, notLike(s, 'Google%'), notLike(s, 'Hebcal%'), notLike(s, 'Nager%'))
        : and(ofYear, like(s, `${name.split(' ')[0]}%`));
      tx.delete(holidaysTable).where(where).run();
    }
    for (const [y, hol] of found) {
      tx.insert(holidaysTable).values({
        occasion: hol.occasion, name: hol.name, year: y, startDate: hol.start, endDate: hol.end, source: hol.source, fetchedAt: now,
      }).onConflictDoUpdate({
        target: [holidaysTable.occasion, holidaysTable.name, holidaysTable.year, holidaysTable.startDate, holidaysTable.source],
        set: { endDate: hol.end, fetchedAt: now },
      }).run();
    }
    setMeta(tx, 'holidays_fetched_at', now);
    setMeta(tx, 'holidays_errors', pyJsonDumps(errors, { ensureAscii: false }));
  });
  return { holidays: found.length, errors, fetched_at: now };
}

/** The previous year too: ranges such as Winter started in December. */
export const calendarYears = (today: IsoDate): number[] => [yearOf(today) - 1, yearOf(today), yearOf(today) + 1];

/** Whole days between two local naive timestamps (Python `(a - b).days`, floored). */
const daysSince = (from: string, to: string): number => Math.floor((Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 86_400_000);

/** `ensure_calendar`'s test: never fetched, fetched calendar_max_age_days (default 7) or more days ago, or a needed year missing. */
export function calendarStale(h: DbHandle, today: IsoDate, cfg: Pick<SeasonsConfig, 'calendar_max_age_days'>): boolean {
  const fetched = getMeta(h.db, 'holidays_fetched_at');
  if (!fetched || daysSince(fetched, nowIso()) >= (cfg.calendar_max_age_days ?? 7)) return true;
  const have = new Set(h.db.selectDistinct({ year: holidaysTable.year }).from(holidaysTable).all().map((r) => r.year));
  return !calendarYears(today).every((y) => have.has(y));
}

/** `ensure_calendar`: fetch when stale (see calendarStale). */
export async function ensureCalendar(h: DbHandle, today: IsoDate, cfg: SeasonsConfig, providers?: HolidayProvider[]): Promise<void> {
  if (calendarStale(h, today, cfg)) await refreshCalendar(h, calendarYears(today), providers, cfg);
}

type HolidayRow = typeof holidaysTable.$inferSelect;
type BestRow = HolidayRow & { others: string };

/** `best_rows`: one row per (occasion, name, year), the best-ranked source; disagreeing web sources as a note. */
export function bestRows(h: DbHandle, occasions: Readonly<Record<string, unknown>>): BestRow[] {
  const groups = new Map<string, HolidayRow[]>();
  for (const r of h.db.select().from(holidaysTable).orderBy(asc(sql`rowid`)).all()) {
    if (!Object.hasOwn(occasions, r.occasion)) continue;
    const key = JSON.stringify([r.occasion, r.name, r.year]);
    const g = groups.get(key);
    if (g) g.push(r);
    else groups.set(key, [r]);
  }
  return [...groups.values()].map((rows) => {
    const sorted = pySorted(rows, { key: (r) => [sourceRank(r.source), r.startDate] });
    const best = sorted[0]!;
    const others = new Set(sorted.slice(1).filter((r) => sourceRank(r.source) < 9 && r.startDate !== best.startDate)
      .map((r) => `${r.source.split(' (')[0]}: ${r.startDate}`));
    return { ...best, others: [...others].sort(comparePyStr).join(', ') };
  });
}

/** `upcoming` → (occasions overlapping [today, today + lookahead] nearest first, occasions that could not be dated). */
export function upcoming(h: DbHandle, today: IsoDate, cfg: SeasonsConfig): [Upcoming[], string[]] {
  const windowEnd = addDays(today, cfg.lookahead_days ?? 90);
  const out: Upcoming[] = [];
  const dated = new Set<string>();
  for (const r of bestRows(h, cfg.occasions)) {
    if (r.year === yearOf(today) || r.year === yearOf(today) + 1) dated.add(r.occasion);
    if (r.endDate < today || r.startDate > windowEnd) continue;
    out.push({
      occasion: r.occasion, name: r.name, start: r.startDate, end: r.endDate, source: r.source,
      days_until: Math.max(0, daysBetween(today, r.startDate)), other_sources: r.others,
    });
  }
  const sorted = pySorted(out, { key: (u) => [u.start, u.occasion] });
  const undated = Object.keys(cfg.occasions).filter((o) => !dated.has(o)).sort(comparePyStr);
  return [sorted, undated];
}
