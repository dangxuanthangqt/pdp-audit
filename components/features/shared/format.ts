/** "2026-11-12T10:00:00" -> "2026-11-12 10:00". The tool stores local naive timestamps (lib/db/time.ts). */
export const formatTimestamp = (value: string | null | undefined): string => (value ? value.slice(0, 16).replace('T', ' ') : '');

export const formatDay = (value: string | null | undefined): string => (value ? value.slice(0, 10) : '');

/** Whole-number percentage, 0 when there is nothing to divide by. */
export const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((100 * part) / whole) : 0);

/** Vietnamese count with a unit: "3 collection". No plural form in Vietnamese. */
export const count = (n: number, unit: string): string => `${n} ${unit}`;

/** Run time in Vietnamese: "45 giây", "20 phút 34 giây", "1 giờ 5 phút" (seconds dropped once it reaches an hour). */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (hours) return minutes ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
  if (minutes) return seconds ? `${minutes} phút ${seconds} giây` : `${minutes} phút`;
  return `${seconds} giây`;
}
