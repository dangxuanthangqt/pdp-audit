# Python quirks found during the port

Status: recorded 2026-11-30, after phases 03 and 04; item 7 added 2026-12-01 (phase 09 review). Python source: `lovepop-pdp-audit/audit/` (read-only reference). Parity result: 140,369 of 140,369 golden rows equal on all six fields, `tests/parity/allowed-diffs.yaml` empty (see `docs/dev-setup.md`, "Parity with Python").

Rule used for every item: where Python's behaviour is observable and deterministic, the port keeps it, even when it looks wrong. Where Python is non-deterministic (hash order), the port picks one deterministic order. Nothing here changes a golden row, except the open question at the end.

## Kept for parity

| # | Python behaviour | Where (Python) | Port |
|---|---|---|---|
| 1 | `_mode_compare` checks the catalog index first and returns MANUAL "Catalog index missing ..." before the `no_ref_label` branch runs, so a missing index never produces the NO_REFERENCE label | `checks/price.py:568-573` | Same order: `lib/checks/price/peer-mode.ts` (`modeCompare`) |
| 2 | A variant without a price table raises `KeyError` (`rule["variants"][variant]` and similar lookups) and nothing in `checks/runner.py` or `price.py` catches it, so the exception propagates; there is no NO_REFERENCE fallback | `checks/price.py:212, 230, 450, 613` | `fixed()` throws `Error("KeyError: no price table for ...")` in `lib/checks/price/fixed-outcome.ts` |
| 3 | `Retry-After` is read with `float()`. The HTTP-date form raises `ValueError` and falls back to the default wait: 15 s after a 429, `2 ** (attempt + 1)` s after a 5xx. Not changed by user decision | `fetch/http.py:156-160` | `retryAfterSeconds` in `lib/fetch/retry-math.ts` |
| 4 | `flash_sale_badge` metafield is stored as `str(value)`. A JSON `25.0` becomes `"25.0"` in Python; `JSON.parse` has no int/float distinction, so the port gives `"25"`. No golden row or committed sample is affected | `fetch/parse.py:173-174` | `parsePdpHtml` in `lib/fetch/html-parse.ts` (`pyStr` of a JS number). Verified: `25.0` gives `"25"` |

## Python defects the port does not reproduce

| # | Python behaviour | Where (Python) | Port |
|---|---|---|---|
| 5 | `_got` is dead code: defined, never called | `checks/naming.py:91` | Not ported |
| 6 | `license_property` metafield that is a list or dict: `mprop in NOT_SET_VALUES` tests membership in a `set`, so an unhashable value raises `TypeError`, uncaught like item 2 | `checks/price.py:654-657` | `isNotSetValue` (`lib/sources/odoo-fields.ts`) is false for non-strings, so the value counts as set and the check completes. No golden row has such a value |
| 7 | The image cache is keyed by position only: `_cached(stem)` reuses `<handle>/w600/NN.ext` whatever URL position NN has now. A product is re-prepared because its content changed; if its `image_urls` changed, the old pictures are reused, the AI grades old pictures against new text, and the new fingerprint then marks the result fresh (found in the group E review) | `image_desc.py` `_cached`, `_download` | The cache is tied to the URL: `<handle>/w600/sources.json` records the URL of each `NN`; a different or unrecorded URL is downloaded again (`lib/image-check/image-sources.ts`). Deviation 14 in `python-deviations.md` |

## Hash-order non-determinism, made deterministic

Python iterates sets (and a dict built from a set), so the order of ties changes with `PYTHONHASHSEED`. Proof that no current golden row depends on it: the Python checkers were run over the whole golden snapshot with seeds 0 to 11 and each run reproduced `large/check-results.jsonl` byte for byte (header of `tests/parity/allowed-diffs.yaml`). Commit `e32bbc7` fixed the port's order:

| Where | Python | Port order |
|---|---|---|
| N7 other-license hits (first name in the FAIL message) | `checks/naming.py:251, 434` iterates a dict built from the `license_names` set | By position in the title, then name (`lib/checks/naming/license.ts`) |
| Occasion found in a title, equal-length names | `checks/price.py:457` `sorted(set, key=len, reverse=True)` | Name order inside each length (`lib/checks/price/wreath-nesting.ts`) |
| Unknown-word list when words differ in case only | `checks/naming.py:387` `sorted(set, key=str.casefold)` | Casefold, then raw text (`lib/checks/naming/spelling-recipient.ts`) |
| License to brand map, brand tie | `Counter.most_common` keeps first-counted; depends on Odoo row order | Odoo rows are read in file order; the DB reader uses `ORDER BY rowid` (`lib/migrate/python-db-reader.ts`) |

`tests/unit/checks-extra/deterministic-ordering.test.ts` covers these.

## Open question for Vi

One golden row differs from the result Python had stored in `audit.db` (2026-11-17, per the phase 04 notes): check item `odoo_msrp` of `enchantingly-eerie-halloween-wreath-and-sentiment-set-for-niece` (SKU VB10713) was PASS and is now FAIL, "Odoo original price $26, rule $21". It is the only status change among the 26,877 rows of the 1,581 scanned products (`large/check-results-vs-stored-summary.json`: `odoo_msrp` PASS to FAIL: 1). The port equals today's Python output, so this is not a port defect. Open: did the Odoo price or the rule change since 2026-11-17, or is the new FAIL a real finding?
