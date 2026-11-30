// API the ported season tests expect from phase 05 (lib/season/**). Python `holidays.py`, `seasons.py`,
// `pipeline.refresh_season`. Dates are ISO "YYYY-MM-DD" strings (lib/domain/season.ts).

import type { DbHandle } from '@/lib/db/client';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { HolidayProvider, IsoDate, Upcoming } from '@/lib/domain/season';
import type { OccasionConfig, SeasonsFile } from '@/lib/rules/schemas-config';
import type { SeasonPanel, SeasonSummary } from '@/lib/views/types';
import type { PoliteClientApi, StorefrontApi } from './fetch-contract';
import type { CheckProductsFn, CheckRun } from './scan-contract';

export interface DateRulesModule {
  /** holidays.apply_rule(year, "4th thu nov" | "easter" | "sun after 1st mon sep"). */
  applyRule(year: number, rule: string): IsoDate;
}

export interface HolidayProvidersModule {
  RuleProvider: new () => HolidayProvider;
  HebcalProvider: new (client?: PoliteClientApi) => HolidayProvider;
  NagerProvider: new (country: string, key: string, client?: PoliteClientApi) => HolidayProvider;
  GoogleCalendarProvider: new (client?: PoliteClientApi, calendars?: Record<string, string>) => HolidayProvider;
}

export interface HolidaysModule {
  /** holidays.refresh_calendar: a failing provider keeps its cached rows and is reported in `errors`. */
  refreshCalendar(db: DbHandle, years: number[], providers: HolidayProvider[], cfg?: SeasonsFile): Promise<{
    holidays: number; errors: string[]; fetched_at: string;
  }>;
  /** holidays.upcoming → (occasions in the look-ahead window nearest first, undated occasions). */
  upcoming(db: DbHandle, today: IsoDate, cfg: SeasonsFile): [Upcoming[], string[]];
  calendarYears(today: IsoDate): number[];
}

/** A `collections` row (Python sqlite3.Row). */
export interface CollectionRow {
  handle: string;
  title: string | null;
  on_site: number | boolean | null;
  last_scanned_at: string | null;
  members_refreshed_at: string | null;
  [column: string]: unknown;
}

export interface SeasonsModule {
  slug(occasion: string): string;
  occasionFromSlug(cfg: SeasonsFile, slug: string): string | null;
  matchesCollection(occ: OccasionConfig, handle: string, title: string | null): boolean;
  seasonalCollections(db: DbHandle, occ: OccasionConfig): CollectionRow[];
  seasonSummary(db: DbHandle, occasion: string, cfg: SeasonsFile, opts: { doneKeys: Set<string>; skuOf: Record<string, string> }): SeasonSummary;
  dateLabel(start: IsoDate, end: IsoDate): string;
  whenLabel(start: IsoDate, end: IsoDate, today: IsoDate): string;
}

export interface PanelModule {
  /** seasons.panel: rows carry `u` (Upcoming), `s` (season summary), labels. */
  panel(db: DbHandle, today: IsoDate, opts: {
    doneKeys: Set<string>; skuOf: Record<string, string>; cfg?: SeasonsFile; providers?: HolidayProvider[];
  }): Promise<SeasonPanel>;
}

/** pipeline.SeasonRun. */
export interface SeasonRun {
  occasion: string;
  collections: number;
  refreshed: string[];
  errors: string[];
  gone: string[];
  partB: number;
  pdpFetched: number;
  check: CheckRun | null;
}
export interface RefreshSeasonModule {
  /** pipeline.refresh_season; `checkProducts` replaces the monkeypatched pipeline.check_products. */
  refreshSeason(db: DbHandle, occasion: string, opts?: {
    sf?: StorefrontApi; cfg?: SeasonsFile; progress?: NotifyFn; checkProducts?: CheckProductsFn;
  }): Promise<SeasonRun>;
}
