// All-day events of an iCalendar file (Python `holidays.parse_ics`): (date, title) per VEVENT that has both a
// `DTSTART;VALUE=DATE:YYYYMMDD` and a `SUMMARY:` line. An impossible date fails like Python's strptime (ValueError).

import type { IsoDate } from '@/lib/domain/season';
import { pyFindall, pySearch } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex, PY_RE } from '@/lib/py-compat/unicode-regex';
import { HolidaySourceError } from './holiday-source-error';
import { isoDate } from './date-rules';

const EVENT = pyRegex('BEGIN:VEVENT(.*?)END:VEVENT', PY_RE.DOTALL);
const DTSTART = pyRegex('DTSTART;VALUE=DATE:(\\d{8})');
const SUMMARY = pyRegex('SUMMARY:(.*)');

function ymd(text: string): IsoDate {
  if (!/^[0-9]{8}$/.test(text)) throw new HolidaySourceError(`time data '${text}' does not match format '%Y%m%d'`);
  try {
    return isoDate(Number(text.slice(0, 4)), Number(text.slice(4, 6)), Number(text.slice(6, 8)));
  } catch {
    throw new HolidaySourceError(`time data '${text}' does not match format '%Y%m%d'`);
  }
}

export function parseIcs(text: string): [date: IsoDate, title: string][] {
  const out: [IsoDate, string][] = [];
  for (const ev of pyFindall(EVENT, text) as string[]) {
    const d = pySearch(DTSTART, ev);
    const s = pySearch(SUMMARY, ev);
    if (d && s) out.push([ymd(d.groups[0]!), pyStrip(s.groups[0] ?? '').replaceAll('\\,', ',')]);
  }
  return out;
}
