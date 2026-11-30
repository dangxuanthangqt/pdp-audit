// Text helpers and regexes of Python `audit/checks/naming.py` (module level), shared with content.py.

import { normQuotes } from '@/lib/py-compat/quotes';
import { pySub } from '@/lib/py-compat/regex-match';
import { nfc, pyStrip } from '@/lib/py-compat/str-methods';
import { PY_RE, pyRegex } from '@/lib/py-compat/unicode-regex';

export { normQuotes };

export const SMALL_WORDS: ReadonlySet<string> = new Set(['a', 'an', 'and', 'the', 'of', 'for', 'to', 'in', 'on', 'with', 'or', 'at', 'by', 'from']);
export const GENERIC_RECIPIENTS: ReadonlySet<string> = new Set(['anyone', 'anyone you love', 'not set', 'not applicable', '']);
/** `ch in tuple(SYMBOLS)` with SYMBOLS = "™®": exactly one of the two symbols. */
export const isSymbol = (ch: string): boolean => ch === '™' || ch === '®';

/** Any letter, incl. accented (Fiancé, Cumpleaños). */
const L = '[^\\W\\d_]';
/** A word: letters, inner apostrophes and hyphens ("Pop-Up", "Mother's"). */
export const WORD_RX = pyRegex(`${L}+(?:'${L}+)*(?:-${L}+(?:'${L}+)*)*`);
export const CONTRACTION_RX = pyRegex("'(s|re|ve|ll|d|m|t)$", PY_RE.IGNORECASE);

/** `norm_space`: whitespace runs → one space, stripped. */
export const normSpace = (s: string | null | undefined): string => pyStrip(pySub(pyRegex('\\s+'), ' ', s ?? ''));

/** `norm_title`: duplicate / Odoo comparison key, whitespace and quote style normalized. */
export const normTitle = (s: string | null | undefined): string => normSpace(nfc(normQuotes(s)));

/** Quoted segments, skipped by N4/N5: "…", “…”, and '…' / ‘…’ that start a word. */
const QUOTED = pyRegex('"[^"]*"|“[^”]*”|(?:(?<=\\s)|^)[\'‘][^\'’]+[\'’](?=[\\s,.:;!?)]|$)');

export const stripQuoted = (s: string): string => pySub(QUOTED, ' ', s);
