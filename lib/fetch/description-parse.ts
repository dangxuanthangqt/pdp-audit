// Description HTML -> lines -> Cover / Inside fields (Python `audit/fetch/parse.py`, first half).

import { htmlUnescape } from '@/lib/py-compat/html-unescape';
import { pyMatch, pySub } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex, PY_RE } from '@/lib/py-compat/unicode-regex';

const BLOCK_END = pyRegex('<\\s*(br\\s*/?|/p|/div|/li|/h[1-6]|/ul|/ol|/tr)\\s*>', PY_RE.IGNORECASE);
const TAG = /<[^>]+>/g;
const SPACES = /[ \t\r\f\v]+/g;

/** Strip tags, keep block boundaries as line breaks, normalize whitespace, drop empty lines. */
export function htmlToLines(bodyHtml: string | null | undefined): string[] {
  if (!bodyHtml) return [];
  let text = pySub(BLOCK_END, '\n', bodyHtml);
  text = text.replace(TAG, '');
  text = htmlUnescape(text).replaceAll('\xa0', ' ');
  return text
    .split('\n')
    .map((line) => pyStrip(line.replace(SPACES, ' ')))
    .filter((line) => line !== '');
}

function field(lines: string[], label: string): string | null {
  const pattern = pyRegex(`^${label}\\s*:\\s*(.*)$`, PY_RE.IGNORECASE);
  for (const line of lines) {
    const m = pyMatch(pattern, line);
    if (m) return pyStrip(m.groups[0] ?? '');
  }
  return null;
}

export interface ParsedDescription {
  cover_text: string | null;
  inside_text: string | null;
  description_text: string;
}

/** description_text plus Cover / Inside, which are null when the description has no such line. */
export function parseDescription(bodyHtml: string | null | undefined): ParsedDescription {
  const lines = htmlToLines(bodyHtml);
  return { description_text: lines.join('\n'), cover_text: field(lines, 'Cover'), inside_text: field(lines, 'Inside') };
}
