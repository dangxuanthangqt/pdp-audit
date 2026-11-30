// Date texts of the season panel (Python `seasons.date_label`, `seasons.when_label`): English month and weekday
// abbreviations as Python's `%b` / `%a` print them in the C locale.

import type { IsoDate } from '@/lib/domain/season';
import { daysBetween, weekday, yearOf } from './date-rules';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const monthOf = (d: IsoDate): number => Number(d.slice(5, 7));
const dayOf = (d: IsoDate): number => Number(d.slice(8, 10));
const b = (d: IsoDate): string => MON[monthOf(d) - 1]!;

/** 'Thu 26 Nov 2026', '4–12 Dec 2026', '1 Mar – 31 May 2026', '26 Dec 2026 – 1 Jan 2027'. */
export function dateLabel(start: IsoDate, end: IsoDate): string {
  if (start === end) return `${DAY[weekday(start)]} ${dayOf(start)} ${b(start)} ${yearOf(start)}`;
  if (yearOf(start) === yearOf(end) && monthOf(start) === monthOf(end)) return `${dayOf(start)}–${dayOf(end)} ${b(end)} ${yearOf(end)}`;
  if (yearOf(start) === yearOf(end)) return `${dayOf(start)} ${b(start)} – ${dayOf(end)} ${b(end)} ${yearOf(end)}`;
  return `${dayOf(start)} ${b(start)} ${yearOf(start)} – ${dayOf(end)} ${b(end)} ${yearOf(end)}`;
}

/** 'tomorrow', 'in 14 days', 'today', 'in progress (until 30 Nov)'. */
export function whenLabel(start: IsoDate, end: IsoDate, today: IsoDate): string {
  if (start > today) {
    const n = daysBetween(today, start);
    return n === 1 ? 'tomorrow' : `in ${n} days`;
  }
  if (start === today && today === end) return 'today';
  return `in progress (until ${dayOf(end)} ${b(end)})`;
}
