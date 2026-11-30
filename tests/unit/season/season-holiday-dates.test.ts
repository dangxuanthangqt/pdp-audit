// Port of tests/test_seasons.py date rules, holiday providers, the 90-day window and labels (docs/business-rules/SEASONS.md).
import { expect, it } from 'vitest';
import type { Holiday, HolidayProvider, IsoDate } from '@/lib/domain/season';
import { jsonResponse } from '../../helpers/http-fakes';
import { openMemoryDb } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { withPytestIds } from '../../helpers/pytest-ids';
import { CFG, client, googleProvider } from './season-test-setup';

const T = 'tests/test_seasons.py::';
const providers = () => portedModule('lib/season/holiday-providers.ts');
const holidays = () => portedModule('lib/season/holidays.ts');
const byOccasion = async (hs: Holiday[] | Promise<Holiday[]>) => Object.fromEntries((await hs).map((h) => [h.occasion, h]));
const byOccasionName = async (hs: Holiday[] | Promise<Holiday[]>) => Object.fromEntries((await hs).map((h) => [`${h.occasion}|${h.name}`, h]));

// ---------------------------------------------------------------- date rules
it.each(withPytestIds(`${T}test_rules`, [
  [2026, '4th thu nov', '2026-11-26'], // Thanksgiving (doc example)
  [2027, '2nd sun may', '2027-05-09'], // Mother's Day
  [2027, '3rd sun jun', '2027-06-20'], // Father's Day
  [2027, 'sun after 1st mon sep', '2027-09-12'], // Grandparents Day: Labor Day Sep 6 → Sun Sep 12
  [2026, 'sun after 1st mon sep', '2026-09-13'], // Labor Day Sep 7 → Sep 13
  [2027, 'easter', '2027-03-28'],
  [2026, 'easter', '2026-04-05'],
] as [number, string, IsoDate][]))('%s', async (_id, year, rule, expected) => {
  expect((await portedModule('lib/season/date-rules.ts')).applyRule(year, rule)).toBe(expected);
});

it(`[py:${T}test_fixed_and_ranges]`, async () => {
  const hs = await byOccasion(new (await providers()).RuleProvider().holidays(2028, CFG.occasions));
  expect(hs['Christmas']!.start).toBe('2028-12-25');
  expect([hs['Kwanzaa']!.start, hs['Kwanzaa']!.end]).toEqual(['2028-12-26', '2029-01-01']); // crosses New Year
  expect(hs['Black History Month']!.end).toBe('2028-02-29'); // "02-end" in a leap year
  expect([hs['Winter']!.start, hs['Winter']!.end]).toEqual(['2028-12-01', '2029-02-28']);
});

it(`[py:${T}test_hebcal_range_skips_erev]`, async () => {
  const pad = (d: number) => String(d).padStart(2, '0');
  const items = [
    ...Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-${pad(i + 4)}`, title: `Chanukah: ${i + 1} Candles` })),
    { date: '2026-12-12', title: 'Chanukah: 8th Day' }, { date: '2026-04-01', title: 'Erev Pesach' },
    ...Array.from({ length: 8 }, (_, i) => ({ date: `2026-04-${pad(i + 2)}`, title: `Pesach ${i + 1}` })),
  ];
  const p = new (await providers()).HebcalProvider(await client(() => jsonResponse({ items })));
  const hs = await byOccasion(p.holidays(2026, CFG.occasions));
  expect([hs['Hanukkah']!.start, hs['Hanukkah']!.end]).toEqual(['2026-12-04', '2026-12-12']);
  expect(hs['Passover']!.start).toBe('2026-04-02'); // not the eve
});

it(`[py:${T}test_nager_sg_first_day_and_us_names]`, async () => {
  const items = [{ date: '2027-02-06', name: 'Chinese New Year', localName: 'Chinese New Year' },
    { date: '2027-02-08', name: 'Chinese New Year', localName: 'Chinese New Year' },
    { date: '2027-03-10', name: 'Hari Raya Puasa', localName: 'Hari Raya Puasa' },
    { date: '2027-05-17', name: 'Hari Raya Haji', localName: 'Hari Raya Haji' },
    { date: '2027-10-28', name: 'Deepavali', localName: 'Deepavali' }];
  const p = new (await providers()).NagerProvider('SG', 'nager_sg', await client(() => jsonResponse(items)));
  const hs = await byOccasionName(p.holidays(2027, CFG.occasions));
  expect(hs['Lunar New Year|Lunar New Year']!.start).toBe('2027-02-06');
  expect(hs['Eid|Eid al-Fitr']!.start).toBe('2027-03-10');
  expect(hs['Eid|Eid al-Adha']!.start).toBe('2027-05-17');
  expect(hs['Diwali|Diwali']!.start).toBe('2027-10-28');
});

it(`[py:${T}test_google_calendars]`, async () => {
  const hs = await byOccasionName((await googleProvider()).holidays(2027, CFG.occasions));
  expect(hs['Christmas|Christmas']!.start).toBe('2027-12-25'); // not the substitute day off / the eve
  expect(hs['4th of July|4th of July']!.start).toBe('2027-07-04');
  expect(hs['Thanksgiving|Thanksgiving']!.source).toBe('Google (United States)');
  const h = hs['Hanukkah|Hanukkah']!;
  expect([h.start, h.end]).toEqual(['2027-12-25', '2028-01-01']); // Day 1–8, across New Year
  expect(hs['Passover|Passover']!.start).toBe('2027-04-22'); // not the eve
  expect(hs['Eid|Eid al-Fitr']!.start).toBe('2027-03-10');
  expect(hs['Eid|Eid al-Adha']!.start).toBe('2027-05-17');
  expect(hs['Diwali|Diwali']!.start).toBe('2027-10-29');
  expect(hs['Lunar New Year|Lunar New Year']!.start).toBe('2027-02-06');
});

it(`[py:${T}test_best_source_wins_and_disagreement_is_shown]`, async () => {
  const hebcalOneDayEarlier: HolidayProvider = {
    name: 'Hebcal',
    holidays: (year) => (year === 2027 ? [{ occasion: 'Hanukkah', name: 'Hanukkah', start: '2027-12-24', end: '2027-12-31', source: 'Hebcal' }] : []),
  };
  const conn = openMemoryDb();
  const H = await holidays();
  await H.refreshCalendar(conn, [2026, 2027, 2028], [await googleProvider(), hebcalOneDayEarlier, new (await providers()).RuleProvider()], CFG);
  const [ups, undated] = H.upcoming(conn, '2027-11-20', CFG);
  const xmas = ups.find((u) => u.occasion === 'Christmas')!;
  expect(xmas.source.startsWith('Google')).toBe(true);
  expect(xmas.other_sources).toBe(''); // rule date agrees: no note
  const hk = ups.find((u) => u.occasion === 'Hanukkah')!;
  expect(hk.start).toBe('2027-12-25');
  expect(hk.other_sources).toBe('Hebcal: 2027-12-24');
  expect(undated).not.toContain('Christmas in July'); // fixed date 07-25 (Vi)
});

it(`[py:${T}test_vi_confirmed_dates]`, async () => {
  const hs = await byOccasion(new (await providers()).RuleProvider().holidays(2027, CFG.occasions));
  expect(hs['Christmas in July']!.start).toBe('2027-07-25'); // Vi 2026-11-19
  expect([hs['Graduations']!.start, hs['Graduations']!.end]).toEqual(['2027-05-01', '2027-06-30']); // Vi 2026-11-19
});

// ---------------------------------------------------------------- window (doc example: today = 2026-11-12)
const fakeHebcal: HolidayProvider = {
  name: 'Hebcal',
  holidays: (year) => (year === 2026 ? [{ occasion: 'Hanukkah', name: 'Hanukkah', start: '2026-12-04', end: '2026-12-12', source: 'Hebcal' }] : []),
};
const fakeSG: HolidayProvider = {
  name: 'Nager.Date (SG)',
  holidays(year) {
    if (year === 2027) return [{ occasion: 'Lunar New Year', name: 'Lunar New Year', start: '2027-02-06', end: '2027-02-06', source: this.name }];
    if (year === 2026) return [{ occasion: 'Diwali', name: 'Diwali', start: '2026-11-08', end: '2026-11-08', source: this.name }];
    return [];
  },
};

it(`[py:${T}test_upcoming_window_matches_doc_example]`, async () => {
  const conn = openMemoryDb();
  const today = '2026-11-12';
  const H = await holidays();
  await H.refreshCalendar(conn, H.calendarYears(today), [new (await providers()).RuleProvider(), fakeHebcal, fakeSG], CFG);
  const [ups, undated] = H.upcoming(conn, today, CFG);
  const names = ups.map((u) => u.occasion);
  for (const o of ['Thanksgiving', 'Hanukkah', 'Christmas', 'Kwanzaa', 'New Year', 'Lunar New Year', 'Groundhog Day',
    'Black History Month', 'Fall', 'Winter']) expect(names, o).toContain(o);
  expect(names).not.toContain('Dia de los Muertos'); // passed
  expect(names).not.toContain('Diwali');
  // The doc example also lists Galentine's/Valentine's, but Nov 12 + 90 days = Feb 10: they enter the window on Nov 15/16
  expect(names).not.toContain('Valentine’s Day');
  const later = H.upcoming(conn, '2026-11-17', CFG)[0].map((u) => u.occasion);
  expect(later).toContain('Galentine’s Day');
  expect(later).toContain('Valentine’s Day');
  expect(names.indexOf('Thanksgiving')).toBeLessThan(names.indexOf('Hanukkah')); // nearest first
  expect(names.indexOf('Hanukkah')).toBeLessThan(names.indexOf('Christmas'));
  const fall = ups.find((u) => u.occasion === 'Fall')!;
  expect(fall.days_until).toBe(0); // in progress
  expect(undated).toContain('Passover'); // no source returned a date
  expect(undated).toContain('Eid');
});

it(`[py:${T}test_failed_provider_is_reported_and_keeps_old_rows]`, async () => {
  const { FetchError } = await portedModule('lib/fetch/polite-client.ts');
  const broken: HolidayProvider = { name: 'Hebcal', holidays: () => { throw new FetchError('HTTP 500'); } };
  const conn = openMemoryDb();
  const H = await holidays();
  await H.refreshCalendar(conn, [2026], [fakeHebcal], CFG);
  const res = await H.refreshCalendar(conn, [2026], [broken], CFG);
  expect(res.errors.length).toBeGreaterThan(0);
  expect(res.errors[0]).toContain('HTTP 500');
  expect(H.upcoming(conn, '2026-11-12', CFG)[0].some((u) => u.occasion === 'Hanukkah')).toBe(true);
});

it(`[py:${T}test_labels]`, async () => {
  const { dateLabel, whenLabel } = await portedModule('lib/season/seasons.ts');
  expect(dateLabel('2026-11-26', '2026-11-26')).toBe('Thu 26 Nov 2026');
  expect(dateLabel('2026-12-04', '2026-12-12')).toBe('4–12 Dec 2026');
  expect(dateLabel('2026-12-26', '2027-01-01')).toBe('26 Dec 2026 – 1 Jan 2027');
  expect(whenLabel('2026-11-26', '2026-11-26', '2026-11-12')).toBe('in 14 days');
  expect(whenLabel('2026-09-01', '2026-11-30', '2026-11-12').startsWith('in progress')).toBe(true);
});
