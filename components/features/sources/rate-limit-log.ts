// The evidence log of HTTP 429 answers (lib/fetch/rate-limit-log.ts writes it): one tab-separated line per answer,
// `time \t HTTP 429 \t url \t server=… \t cf-ray=… \t retry-after=… \t body='…'`. Read only, newest last in the file.

export interface RateLimitEntry {
  time: string;
  status: string;
  url: string;
  server: string;
  cfRay: string;
  retryAfter: string;
  body: string;
}

const field = (parts: readonly string[], name: string): string => {
  const hit = parts.find((p) => p.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : '';
};

/** Parse the log text; lines that do not look like an entry are skipped. Newest first, at most `limit` entries. */
export function parseRateLimitLog(text: string, limit = 50): { entries: RateLimitEntry[]; total: number } {
  const entries: RateLimitEntry[] = [];
  for (const line of text.split('\n')) {
    const parts = line.split('\t');
    if (parts.length < 3 || !parts[1]?.startsWith('HTTP ')) continue;
    entries.push({
      time: parts[0] ?? '',
      status: (parts[1] ?? '').replace(/^HTTP /, ''),
      url: parts[2] ?? '',
      server: field(parts, 'server'),
      cfRay: field(parts, 'cf-ray'),
      retryAfter: field(parts, 'retry-after'),
      body: field(parts, 'body'),
    });
  }
  return { entries: entries.reverse().slice(0, limit), total: entries.length };
}
