# HTML parser: cheerio on parse5

Status: decided in phase 03 (2026-11-30). Code: `lib/fetch/html-parse.ts` (`load` from `cheerio`, default parse5 tree builder).

## Decision

Parse storefront HTML (PDP metafields, Flash Sale badge, Personalize button, collection grid config, bubbles, site links) with `cheerio` using its default parser, parse5. Python uses selectolax's Lexbor (`audit/fetch/parse.py`); both are spec-compliant HTML5 tree builders, which is why broken markup lands in the same tree.

## Evidence

| Check | Result |
|---|---|
| Committed small set (`tests/fixtures/golden/html-samples-small`: PDP, collection, JS, products-json, 20+ synthetic pages) against Python `parsed.json` | 100% equal, in `npm test` (`tests/unit/fetch-extra/html-golden-parity.test.ts`) |
| Large set (`tests/fixtures/golden/large/html-samples`, every sample the Python tool cached, git-ignored) | 100% equal, same test, runs only where `large/` exists |
| 387 PDPs cached in the Python database (the only scanned products with PDP HTML) | `flash_sale`, `personalize` and metafields equal Python's stored values. One-off phase 03 comparison, not a committed test |

## Cost, and why it does not matter

Measured on the 41 large-set PDPs (about 800 KB each): parse5 about 24-28 ms per PDP, htmlparser2 (cheerio's other parser) about 5-6 ms (phase 03 notes: 28 ms against 6.4 ms; re-run 2026-11-30: 24.0 against 5.2 ms). The client spaces requests at least 0.5 s apart (`MAX_REQUESTS_PER_SECOND = 2.0` in `lib/fetch/fetch-config.ts`), so parsing is under 6% of the time between two PDP fetches. The faster parser would save nothing a user can see, and the first choice has the proven equality above.

## Not evaluated

`node-html-parser` was not tried: it is not installed, and cheerio on parse5 already met the 100% bar. `htmlparser2` was measured for speed only, as a comparison; no claim here that it matches Python on every sample.

## When to revisit

If a real scan hits a page where the parsed result differs from what Lexbor gave: add that page to `tests/fixtures/golden/html-samples-small` with its Python `parsed.json` entry (`scripts/python/export-html-samples.py`) before changing the parser.
