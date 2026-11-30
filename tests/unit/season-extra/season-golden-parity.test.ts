// The offline season data of the Python tool (tests/fixtures/golden/season-golden.json, phase 00): rule dates for
// 2024–2030, the upcoming window for four fixed "today" values with the rule provider only, slugs and date labels.
import { describe, expect, it } from 'vitest';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { RuleProvider } from '@/lib/season/holiday-providers';
import { calendarYears, refreshCalendar, upcoming } from '@/lib/season/holidays';
import { dateLabel, occasionFromSlug, slug, whenLabel, words } from '@/lib/season/seasons';
import { readGoldenJson } from '../../helpers/golden-fixtures';
import { openMemoryDb } from '../../helpers/memory-db';

interface HolidayRow { occasion: string; name: string; start: string; end: string; source: string }
interface UpcomingRow extends HolidayRow { days_until: number; other_sources: string; date_label: string; when_label: string }
interface Golden {
  config: { lookahead_days: number; occasions: string[] };
  rule_dates_by_year: Record<string, HolidayRow[]>;
  upcoming_by_today: { today: string; years: number[]; upcoming: UpcomingRow[]; undated: string[] }[];
  slug_cases: { text: string; slug: string; words: string }[];
  occasion_from_slug: Record<string, string>;
  date_label_cases: { start: string; end: string; label: string }[];
  when_label_cases: { start: string; end: string; today: string; label: string }[];
}
const G = readGoldenJson<Golden>('season-golden.json');
const CFG = loadSeasonsConfig();
const byKey = (rows: HolidayRow[]) => [...rows].sort((a, b) => (a.occasion + a.name < b.occasion + b.name ? -1 : 1));

describe('season golden data (Python, offline)', () => {
  it('the config has the same occasions in the same order', () => {
    expect(Object.keys(CFG.occasions)).toEqual(G.config.occasions);
    expect(CFG.lookahead_days).toBe(G.config.lookahead_days);
  });

  it.each(Object.keys(G.rule_dates_by_year).map((y) => [y] as const))('rule dates of %s', (year) => {
    const got = new RuleProvider().holidays(Number(year), CFG.occasions);
    expect(byKey(got)).toEqual(byKey(G.rule_dates_by_year[year]!));
  });

  it.each(G.upcoming_by_today.map((u) => [u.today, u] as const))('upcoming window for today = %s', async (today, u) => {
    expect(calendarYears(today)).toEqual(u.years);
    const conn = openMemoryDb();
    await refreshCalendar(conn, calendarYears(today), [new RuleProvider()], CFG);
    const [ups, undated] = upcoming(conn, today, CFG);
    expect(ups.map((x) => ({ ...x, date_label: dateLabel(x.start, x.end), when_label: whenLabel(x.start, x.end, today) }))).toEqual(u.upcoming);
    expect(undated).toEqual(u.undated);
  });

  it('slugs, words and occasion_from_slug', () => {
    for (const c of G.slug_cases) {
      expect(slug(c.text), c.text).toBe(c.slug);
      expect(words(c.text), c.text).toBe(c.words);
    }
    for (const [s, occ] of Object.entries(G.occasion_from_slug)) expect(occasionFromSlug(CFG, s)).toBe(occ);
  });

  it('date and when labels', () => {
    for (const c of G.date_label_cases) expect(dateLabel(c.start, c.end)).toBe(c.label);
    for (const c of G.when_label_cases) expect(whenLabel(c.start, c.end, c.today)).toBe(c.label);
  });
});
