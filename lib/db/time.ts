// One timestamp format for every column the TS code writes (jobs, meta, worker lock, ...),
// identical to Python `audit/db.py now_iso()`: `datetime.now().isoformat(timespec="seconds")`,
// i.e. LOCAL naive time `YYYY-MM-DDTHH:MM:SS` (no fraction, no Z, no offset).
//
// The Python tool compares these strings lexicographically (`last_seen_at >= catalog_refreshed_at`),
// so mixing in UTC or `.000Z` values would compare wrongly. Never write `toISOString()` to the database.
//
// Zone: the process timezone (same as Python). Env `PDP_TIMEZONE` (IANA name) overrides it.
// Naive local time repeats an hour at the end of daylight saving: same trade-off as Python.

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23', // midnight is "00", not "24"
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      throw new Error(`Invalid PDP_TIMEZONE "${timeZone}": use an IANA name such as Asia/Ho_Chi_Minh.`);
    }
    formatters.set(timeZone, f);
  }
  return f;
}

const pad = (n: number): string => String(n).padStart(2, '0');

export function nowIso(date: Date = new Date()): string {
  const timeZone = process.env.PDP_TIMEZONE?.trim();
  if (timeZone) {
    const p: Record<string, string> = {};
    for (const part of formatterFor(timeZone).formatToParts(date)) p[part.type] = part.value;
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  }
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
