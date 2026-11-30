/** "2026-11-12T10:00:00" -> "2026-11-12 10:00". The tool stores local naive timestamps (lib/db/time.ts). */
export const formatTimestamp = (value: string | null | undefined): string => (value ? value.slice(0, 16).replace('T', ' ') : '');

export const formatDay = (value: string | null | undefined): string => (value ? value.slice(0, 10) : '');

/** Whole-number percentage, 0 when there is nothing to divide by. */
export const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((100 * part) / whole) : 0);

/** Vietnamese count with a unit: "3 collection". No plural form in Vietnamese. */
export const count = (n: number, unit: string): string => `${n} ${unit}`;
