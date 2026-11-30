// Calendar arithmetic for the holiday calendar (Python `holidays.py` date helpers: nth_weekday, easter, month_day,
// apply_rule, runs). Dates are ISO "YYYY-MM-DD" strings (Python datetime.date); arithmetic runs on UTC midnight so no
// time zone or daylight-saving shift can move a day. Weekdays are Python's: Monday = 0.

import type { IsoDate } from '@/lib/domain/season';
import { pyRepr } from '@/lib/py-compat/py-repr';
import { pyFullmatch } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex } from '@/lib/py-compat/unicode-regex';

/** A date rule, fixed day or range of seasons.yaml that cannot be read (Python ValueError / KeyError). */
export class DateRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DateRuleError';
  }
}

export const WEEKDAYS: Readonly<Record<string, number>> = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
export const MONTHS: Readonly<Record<string, number>> = Object.fromEntries(
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].map((m, i) => [m, i + 1]),
);
const ORDINALS: Readonly<Record<string, number>> = { '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, last: -1 };

const DAY_MS = 86_400_000;
const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

/** `dt.date(year, month, day)`, refusing an impossible date like Python. */
export function isoDate(year: number, month: number, day: number): IsoDate {
  if (!(month >= 1 && month <= 12)) throw new DateRuleError('month must be in 1..12');
  if (!(day >= 1 && day <= daysInMonth(year, month))) throw new DateRuleError('day is out of range for month');
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

const toMs = (d: IsoDate): number => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const fromMs = (ms: number): IsoDate => {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

export const addDays = (d: IsoDate, n: number): IsoDate => fromMs(toMs(d) + n * DAY_MS);
/** `(b - a).days`. */
export const daysBetween = (a: IsoDate, b: IsoDate): number => Math.round((toMs(b) - toMs(a)) / DAY_MS);
/** `date.weekday()`: Monday = 0 … Sunday = 6. */
export const weekday = (d: IsoDate): number => (new Date(toMs(d)).getUTCDay() + 6) % 7;
export const yearOf = (d: IsoDate): number => Number(d.slice(0, 4));
/** `calendar.monthrange(year, month)[1]`. */
export const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** Python floor modulo (`%` keeps the sign of the divisor). */
const mod = (a: number, n: number): number => ((a % n) + n) % n;

export function nthWeekday(year: number, month: number, wd: number, n: number): IsoDate {
  if (n > 0) {
    const first = isoDate(year, month, 1);
    return addDays(first, mod(wd - weekday(first), 7) + 7 * (n - 1));
  }
  const last = isoDate(year, month, daysInMonth(year, month));
  return addDays(last, -mod(weekday(last) - wd, 7));
}

/** Western (Gregorian) Easter Sunday: anonymous Gregorian algorithm. */
export function easter(year: number): IsoDate {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return isoDate(year, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

/** Python `int(text)` for a month/day field: surrounding whitespace, a sign and `_` between digits allowed. */
function pyInt(text: string): number {
  const t = pyStrip(text);
  if (!/^[+-]?\d+(?:_\d+)*$/.test(t)) throw new DateRuleError(`invalid literal for int() with base 10: ${pyRepr(text)}`);
  return Number(t.replaceAll('_', ''));
}

/** `month_day(year, "MM-DD" | "MM-end")`; a day past the month's end is clamped to it. */
export function monthDay(year: number, md: string): IsoDate {
  const parts = md.split('-');
  if (parts.length !== 2) throw new DateRuleError(`not "MM-DD": ${pyRepr(md)}`);
  const m = pyInt(parts[0]!);
  if (!(m >= 1 && m <= 12)) throw new DateRuleError('bad month number');
  const last = daysInMonth(year, m);
  const d = parts[1] === 'end' ? last : pyInt(parts[1]!);
  return isoDate(year, m, Math.min(d, last));
}

const AFTER_RULE = pyRegex('(\\w{3}) after (\\w+) (\\w{3}) (\\w{3})');
const NTH_RULE = pyRegex('(\\w+) (\\w{3}) (\\w{3})');

const lookup = (table: Readonly<Record<string, number>>, key: string | null | undefined): number => {
  const v = key === undefined || key === null ? undefined : table[key];
  if (v === undefined) throw new DateRuleError(`unknown word ${pyRepr(key ?? null)}`);
  return v;
};

/** `apply_rule(year, "4th thu nov" | "easter" | "sun after 1st mon sep")`. */
export function applyRule(year: number, rule: string): IsoDate {
  const r = pyStrip(rule).toLowerCase();
  if (r === 'easter') return easter(year);
  let m = pyFullmatch(AFTER_RULE, r);
  if (m) {
    const [wd, nth, wd2, mon] = m.groups;
    const anchor = nthWeekday(year, lookup(MONTHS, mon), lookup(WEEKDAYS, wd2), lookup(ORDINALS, nth));
    return addDays(anchor, mod(lookup(WEEKDAYS, wd) - weekday(anchor), 7) || 7);
  }
  m = pyFullmatch(NTH_RULE, r);
  if (m) {
    const [nth, wd, mon] = m.groups;
    return nthWeekday(year, lookup(MONTHS, mon), lookup(WEEKDAYS, wd), lookup(ORDINALS, nth));
  }
  throw new DateRuleError(`Unknown date rule: ${pyRepr(rule)}`);
}

/** Group dates into ranges of consecutive days (Hanukkah Day 1..8 → one range, also across New Year). */
export function runs(days: Iterable<IsoDate>): [start: IsoDate, end: IsoDate][] {
  const out: [IsoDate, IsoDate][] = [];
  for (const d of [...new Set(days)].sort()) {
    const last = out[out.length - 1];
    if (last && daysBetween(last[1], d) <= 1) last[1] = d;
    else out.push([d, d]);
  }
  return out;
}
