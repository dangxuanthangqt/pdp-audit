// The two quote-normalising tables of the Python tool. They differ on purpose: the naming checks also turn a
// no-break space into a plain space; the price checks (occasion matching) do not.

const NAMING_MAP: Record<string, string> = { '’': "'", '‘': "'", '“': '"', '”': '"', '\u00a0': ' ' };
const NAMING_RX = /[’‘“”\u00a0]/g;
const PRICE_RX = /[’‘“”]/g;

/** `checks/naming.py` `norm_quotes`: curly quotes → straight, U+00A0 → space. Also used by content.py, runner.py. */
export const normQuotes = (s: string | null | undefined): string => (s ?? '').replace(NAMING_RX, (c) => NAMING_MAP[c]!);

/** `checks/price.py` `norm_quotes`: curly quotes → straight only. */
export const normQuotesPrice = (s: string | null | undefined): string =>
  (s ?? '').replace(PRICE_RX, (c) => NAMING_MAP[c]!);
