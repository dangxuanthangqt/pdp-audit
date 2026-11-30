// Python `urllib.parse` helpers the storefront code relies on (`quote`, `urlencode`), byte for byte.

const UNRESERVED_EXTRA = /[!'()*]/g; // encodeURIComponent leaves these alone, Python's quote() escapes them

const hex = (c: string): string => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`;

/** `urllib.parse.quote(s, safe=...)`: UTF-8 percent-encoding, upper-case hex, `_.-~` and alphanumerics kept. */
export function pyQuote(s: string, safe = '/'): string {
  return [...s]
    .map((ch) => (safe.includes(ch) ? ch : encodeURIComponent(ch).replace(UNRESERVED_EXTRA, hex)))
    .join('');
}

/** `urllib.parse.urlencode(params)`: `quote_plus` on keys and values (space → "+"). */
export function pyUrlencode(params: Record<string, string | number>): string {
  const plus = (v: string | number): string => pyQuote(String(v), '').replaceAll('%20', '+');
  return Object.entries(params)
    .map(([k, v]) => `${plus(k)}=${plus(v)}`)
    .join('&');
}
