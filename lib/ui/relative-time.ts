/** Unit of a relative age; components show it as `common.relativeTime.<unit>` with `n` = count. */
export type AgeUnit = 'justNow' | 'minutes' | 'hours' | 'days';

export interface AgeParts {
  unit: AgeUnit;
  /** Whole minutes, hours or days (0 for justNow). */
  count: number;
}

/** "just now" under a minute, then whole minutes, hours, days. Future timestamps count as just now. */
export function ageParts(from: Date, now: Date): AgeParts {
  const minutes = Math.floor((now.getTime() - from.getTime()) / 60_000);
  if (minutes < 1) return { unit: 'justNow', count: 0 };
  if (minutes < 60) return { unit: 'minutes', count: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: 'hours', count: hours };
  return { unit: 'days', count: Math.floor(hours / 24) };
}

/** Python-style naive local timestamps ("2026-11-30T17:51:00") parse as local time in `new Date`. */
export function parseLocalTimestamp(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
