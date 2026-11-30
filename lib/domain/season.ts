// Holiday calendar types (Python `holidays.py` Holiday, Upcoming, HolidayProvider). Dates are ISO calendar dates
// "YYYY-MM-DD" (Python `datetime.date`): they compare correctly as strings and serialise as Python's isoformat.

import type { OccasionConfig } from '@/lib/rules/schemas-config';

/** "YYYY-MM-DD". */
export type IsoDate = string;

export interface Holiday {
  /** seasons.yaml occasion key, e.g. "Mother’s Day". */
  occasion: string;
  /** The occasion itself, or the specific holiday when it has several (Eid al-Fitr / Eid al-Adha). */
  name: string;
  start: IsoDate;
  end: IsoDate;
  /** e.g. "Google (United States)", "Hebcal", "Nager.Date (SG)", "fixed date (12-25)". */
  source: string;
}

/** One dated occasion inside the look-ahead window (Python dataclass Upcoming). */
export interface Upcoming extends Holiday {
  /** 0 while in progress. */
  days_until: number;
  /** Other sources that disagree on the date, e.g. "Hebcal: 2027-12-24". */
  other_sources: string;
}

/** A holiday source (Python Protocol HolidayProvider). Network providers fail with a FetchError. */
export interface HolidayProvider {
  readonly name: string;
  holidays(year: number, occasions: Readonly<Record<string, OccasionConfig>>): Holiday[] | Promise<Holiday[]>;
}
