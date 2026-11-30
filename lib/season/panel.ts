// The dashboard panel "Priority – upcoming seasons" (Python `seasons.panel`): one row per upcoming occasion with its
// season summary, read from the holiday cache.
// Deliberate deviation (user decision 2, docs/decisions/python-deviations.md): Python refreshes a stale calendar while
// it renders the dashboard; here a page render only READS the cache and reports `calendar_stale`, and the `holidays`
// job refreshes it. Only a caller that passes `providers` explicitly (tests, a job) gets Python's refresh-when-stale.

import type { DbHandle } from '@/lib/db/client';
import type { HolidayProvider, IsoDate } from '@/lib/domain/season';
import { loadSeasonsConfig, type SeasonsConfig } from '@/lib/rules/rule-sets';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { getMeta, setMeta } from '@/lib/scan/meta';
import type { SeasonPanel, SeasonSummary } from '@/lib/views/types';
import { sourceRank } from './holiday-providers';
import { calendarStale, ensureCalendar, upcoming } from './holidays';
import { buildIndex } from './part-b';
import { dateLabel, whenLabel } from './season-labels';
import { seasonSummary, statusByHandle } from './seasons';

function storedErrors(text: string | null): string[] {
  try {
    const v: unknown = JSON.parse(text || '[]');
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export async function panel(h: DbHandle, today: IsoDate, opts: {
  doneKeys: Set<string>; skuOf: Record<string, string>; cfg?: SeasonsConfig; providers?: HolidayProvider[];
}): Promise<SeasonPanel> {
  const cfg = opts.cfg ?? loadSeasonsConfig();
  if (opts.providers) {
    try {
      await ensureCalendar(h, today, cfg, opts.providers);
    } catch (e) { // the dashboard must still render
      setMeta(h.db, 'holidays_errors', pyJsonDumps([e instanceof Error ? e.message : String(e)]));
    }
  }
  const [ups, undated] = upcoming(h, today, cfg);
  const statuses = statusByHandle(h);
  const index = buildIndex(h);
  const summaries = new Map<string, SeasonSummary>();
  const rows = ups.map((u) => {
    let s = summaries.get(u.occasion);
    if (!s) summaries.set(u.occasion, (s = seasonSummary(h, u.occasion, cfg, { doneKeys: opts.doneKeys, skuOf: opts.skuOf, statuses, index })));
    return {
      u, s, date_label: dateLabel(u.start, u.end), when: whenLabel(u.start, u.end, today),
      label: u.name === u.occasion ? u.occasion : `${u.occasion} (${u.name})`,
    };
  });
  const used = new Set(rows.filter((r) => sourceRank(r.u.source) < 9).map((r) => r.u.source.split(' (')[0]!));
  return {
    rows, undated, lookahead: cfg.lookahead_days ?? 90, fetched_at: getMeta(h.db, 'holidays_fetched_at'),
    errors: storedErrors(getMeta(h.db, 'holidays_errors')), web_sources: [...used].sort((a, b) => sourceRank(a) - sourceRank(b)),
    calendar_stale: calendarStale(h, today, cfg),
  };
}
