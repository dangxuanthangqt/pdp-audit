/** "vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước". Future timestamps count as "vừa xong". */
export function formatAge(from: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - from.getTime()) / 60_000);
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

/** Python-style naive local timestamps ("2026-11-30T17:51:00") parse as local time in `new Date`. */
export function parseLocalTimestamp(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
