import { formatInteger } from '@/i18n/format-integer';

/** "2026-11-12T10:00:00" -> "2026-11-12 10:00". The tool stores local naive timestamps (lib/db/time.ts). */
export const formatTimestamp = (value: string | null | undefined): string => (value ? value.slice(0, 16).replace('T', ' ') : '');

export const formatDay = (value: string | null | undefined): string => (value ? value.slice(0, 10) : '');

/** Whole-number percentage, 0 when there is nothing to divide by. */
export const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((100 * part) / whole) : 0);

/** Vietnamese count with a unit: "3 collection". No plural form in Vietnamese. */
export const count = (n: number, unit: string): string => `${n} ${unit}`;

export type DurationUnit = 'seconds' | 'minutes' | 'minutesSeconds' | 'hours' | 'hoursMinutes';

export interface DurationParts {
  unit: DurationUnit;
  /** Each count (`h`, `m`, `s`, picks the plural) and its text (`hShown`, …, formatInteger). */
  values: { h: number; hShown: string; m: number; mShown: string; s: number; sShown: string };
}

/**
 * Run time as parts, shown as `sources.duration.<unit>` with `values`: "45 giây", "20 phút 34 giây", "1 giờ 5 phút"
 * (seconds dropped once it reaches an hour). Fractions round, a negative clock skew counts as zero.
 */
export function durationParts(totalSeconds: number): DurationParts {
  const total = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const unit: DurationUnit = h ? (m ? 'hoursMinutes' : 'hours') : m ? (s ? 'minutesSeconds' : 'minutes') : 'seconds';
  return { unit, values: { h, hShown: formatInteger(h), m, mShown: formatInteger(m), s, sShown: formatInteger(s) } };
}
