# Golden fixtures from the Python tool (phase 00)

Exports the "right answers" of `lovepop-pdp-audit` (inputs and outputs of the real Python code) into
`tests/fixtures/golden/` so the TypeScript port can be proven against them. No TypeScript logic lives here.

- The Python tool is **read-only**: `data/audit.db` is opened `mode=ro` only to make a copy (`VACUUM INTO`) in the
  scratch dir; every exporter works on the copy. No network access: everything runs from the copy and `data/cache`.
- Output is deterministic (sorted keys, UTF-8, `\n`, gzip mtime 0, no timestamps, `PYTHONHASHSEED=0` in children).

## Run

```bash
# Python 3.12 with lovepop-pdp-audit/requirements.txt installed
export AUDIT_PY_ROOT=../lovepop-pdp-audit        # default: ../lovepop-pdp-audit next to this app
export GOLDEN_SCRATCH=/path/to/scratch           # default: <system temp>/pdp-golden-scratch (holds the DB copy)
python scripts/python/run-all.py --twice         # export everything twice, require identical sha256
python scripts/python/run-all.py --only export-spelling.py
```

`run-all.py` freezes the live `data/audit.db` once (pristine `VACUUM INTO` copy in the scratch dir), collects the
pytest ids (must be exactly 249), starts every export from a fresh copy of that snapshot, runs every `export-*.py`
(`export-check-golden.py` first: it picks the sample that `export-check-inputs.py` then slims), prints sha256 per file
and writes the two manifests. `--twice` fails if any file differs between the two runs; both runs use the same
snapshot, so a scan that Vi runs in between cannot break the comparison.

### Manifests

| File | Lists | Committed |
|---|---|---|
| `tests/fixtures/golden/MANIFEST.json` | sha256 + size of every committed fixture file (incl. `assets/spelling/**`) | yes |
| `tests/fixtures/golden/large/MANIFEST.json` | sha256 + size of the gitignored `large/**` files | no (internal Odoo data) |

Both carry `source`: `audit_db` = `{file, source_mtime_utc, source_bytes, snapshot_sha256}` (sha256 of the pristine
`VACUUM INTO` copy that every exporter worked from; the live file's mtime/size) and `odoo_export` = `{file, sha256, bytes}`
(`Product_product.template_2026-11-11.xlsx`). Same `snapshot_sha256` = same DB content; a different one means the fixtures
came from another snapshot and parity numbers may legitimately differ. A fresh clone can verify `MANIFEST.json` as is.

## Output

`large/` is gitignored (contains internal Odoo data; rebuild with `run-all.py`). Everything else is committed.

| File | Content | Used by |
|---|---|---|
| `pytest-ids.txt` | the 249 pytest node ids | phase 02 port map |
| `large/product-inputs.jsonl` (+ `product-inputs-sample.jsonl`) | exact input dict each checker sees (`product`, `odoo`) with `python_types` (Python type of every field, see below). The committed sample has no `description_html` and only the 13 Odoo fields the checks read | 04 |
| `large/check-results.jsonl` (+ `check-results-sample.jsonl`) | fresh Python run over all 8,257 products x 17 checks; `basis`/`detail` as `json.dumps(sort_keys, ensure_ascii=False)` text; flags `scanned`, `in_catalog`. The sample is stratified (see "Committed sample") | 04 parity |
| `check-sample-selection.json` | the sample rule, its handles and per `(check_item, status)` how many products the full set / the sample have | 04 |
| `check-context-sample.json` | catalog-wide checker inputs reduced to the sample: peer price groups, duplicate-title index (+ sku/price of those handles), license brands, license / occasion name sets, Odoo records of the sample's component SKUs. With the rule YAMLs of the Python tool this is everything phase 04 needs to run parity on the committed set alone (CI) | 04 |
| `check-results-vs-stored-summary.json` | counts + how the re-run differs from the older rows stored in the DB | info |
| `large/index-stats.json` | peer price groups, name-index duplicates, license brand map | 04 |
| `large/image-fingerprints.jsonl`, `image-fingerprint-expected.json` | the 742 stored image fingerprints, recomputed (742/742 equal) | 09 |
| `signoff-fingerprints.jsonl`, `signoff-diff-cases.json` | Done-snapshot fingerprints (real + synthetic: float 19.0, None, Unicode, lists, bool, `default=str`) with the exact `json.dumps` text; `signoff.diff` outputs | 06 |
| `../../assets/spelling/pyspellchecker-en-0.9.1.json.gz` (+ LICENSE) | pyspellchecker 0.9.1 word list (MIT), see its README for the `unknown()` rule | 02/04 |
| `spelling-edge-cases.json`, `spelling-unknown-tokens.json`, `large/spelling-token-results.jsonl`, `large/spelling-hits.jsonl` | `unknown()` per looked-up word (9,348 distinct words), unknown hits per product | 04 |
| `large/html-samples/**`, `html-samples-small/**` + `parsed.json` | cached home / collection / PDP / `.js` / `products.json` bodies, hand-written `synthetic/` pages, and what the Python parsers return | 03 |
| `large/odoo-parse.jsonl`, `odoo-parse-summary.json` | Odoo loader output (19,199 products) + warnings | 03 |
| `season-golden.json`, `large/season-part-b.json` | RuleProvider dates for 4 fixed "today"s, Part A/B per occasion | 05 |
| `excel-shape.json` | structure of the Python Excel export | 06 |
| `pycompat-cases.json` | Python-vs-JS facts: casefold/lower/upper, split(), NFC, every regex of the tool on a battery, `float()` tokens, float `repr`/`round`/format, Counter ties, sorted, `json.dumps`, `html.unescape`, difflib, `license_regex`, `compile_pattern` | 02 |

Floats in fixtures that must stay floats are written `{"$float": "<python repr>"}` (JSON cannot tell `19.0` from `19`).

## Committed sample (stratified, deterministic)

`large/` needs Python and the live DB, so CI and fresh clones only see the committed set. A random 1% sample was almost
all PASS, so failure paths would pass vacuously. The sample (`_sample.py`) is now:

1. baseline: every product with `sha1(handle) % 100 == 0` (about 1 in 100);
2. top-up: for every `(check_item, status)` pair of the full golden set make sure at least **2 products** of the sample
   have it (all products when the full set has fewer). Pairs are visited rarest first (ties by check_item, status),
   candidates ordered by `sha1(handle)`, already-selected products count first.

Result: 111 products x 17 checks = 1,887 rows; all 52 `(check_item, status)` pairs of the full set covered (236 FAIL,
989 MANUAL, 57 NO_REFERENCE rows exist in the full set). No randomness and no row order are involved. `export-check-inputs.py`
proves the slim inputs sufficient: it rebuilds the three checkers from `product-inputs-sample.jsonl` +
`check-context-sample.json` only and requires byte-equal results against `check-results-sample.jsonl`.

## Python types per field (`python_types`)

JSON cannot tell `19.0` from `19`, and the TypeScript side loses the difference at `JSON.parse`. Every exported Odoo /
product / snapshot record that carries numeric fields therefore ships `python_types` next to the data
(`large/odoo-parse.jsonl`, `large/product-inputs.jsonl` + `product-inputs-sample.jsonl`, `signoff-fingerprints.jsonl`,
`html-samples*/parsed.json` normalized records). The type is what Python produced: the Odoo loader (openpyxl cell
storage: `retail_price` is `int` for 18,987 SKUs and `float` for 212) or sqlite3 (INTEGER -> `int`, REAL -> `float`, so
`products.price` and `compare_at_price` are always `float`, e.g. `19.0`).

Convention (`_common.python_types`):

| Rule | Example |
|---|---|
| a map `path -> type`, one entry per scalar leaf | `{"retail_price": "float", "unit_count": "int", "occasion": "None"}` |
| type is one of `int`, `float`, `str`, `bool`, `None` (the string `"None"`) | `bool` is never reported as `int` |
| dict key -> `a.b`; the product inputs keep two maps: `python_types.product`, `python_types.odoo` | `python_types.odoo["compare_at_price"]` |
| list element -> `a[0]` (index), so int/float mixes inside a list stay exact | `components[0].qty` |
| a non-empty list of only strings -> one entry `a[]` | `tags[]`, `image_urls[]` -> `str` |
| absent keys / empty lists have no entry | |

The TS loader mirrors it: read the data with `JSON.parse`, then use `python_types[path]` to decide how a number is
formatted by `lib/py-compat` (a `float` is written Python-style, `19.0`; an `int`, `19`). The numeric Odoo fields that
reach a sign-off fingerprint are `retail_price`, `compare_at_price`, `original_msrp`, `unit_count`.

## Public client tokens in committed HTML (placeholders)

`lovepop.com` pages embed storefront tokens that every browser receives. They are not secrets, but secret scanners flag
them, so the committed `html-samples-small/**` carry placeholders (`_scrub_public_tokens.py`); the gitignored
`large/html-samples/**` keep the originals. `html-samples-small/parsed.json` is computed from the scrubbed bodies, so
parity on the committed files needs no special casing.

| Original | Placeholder in the committed copy |
|---|---|
| Constructor key `key_<12+ alnum>` (`window._accnstrc`, `constructorKey`) | `key_PLACEHOLDER<5 digits>`; the digits are a stable hash of the original, so one key is always the same placeholder |
| Shopify storefront `accessToken` (JSON and JS forms) | `PLACEHOLDER_ACCESSTOKEN` |
| `storefrontToken` | `PLACEHOLDER_STOREFRONTTOKEN` |
| analytics `token` (UUID) | `PLACEHOLDER_TOKEN` |
| ZIP lookup `smartyApiKey` | `PLACEHOLDER_SMARTYAPIKEY` |
| hand-written synthetic pages (`key_AbC123xyz`, `key_ZZ9`) | unchanged: already fake, and `collection-key-in-script-only` must keep a key the parser reads |

The export fails if any committed body still matches the token patterns. Note: the first fixture commit (`b5f69c2`)
still holds the original tokens in git history; squash/rewrite before the first push to a remote if the scanner matters.

## Known gaps (reported, not faked)

- The offline HTTP cache holds no Flash Sale PDP, no collection page with bubbles and no collection without a Constructor
  grid. `html-samples*/synthetic/` has hand-written pages for those cases (run through the real Python parsers); real
  samples must come from phase 03 when the worker runs.
- The 1,581 "scanned" products: only 387 have PDP HTML in the DB (`flash_sale` known); the rest run with `flash_sale=None`,
  exactly as the Python tool did.

- `tests/fixtures/golden/excel-shape.json` was edited by hand on 2026-12-02 (deviation 18 in `docs/decisions/python-deviations.md`): the sentence
  " (docs/IMAGE_DESC_CHECK.md)" was removed from the image-row reason. If `export-excel-shape.py` regenerates the file, strip that sentence
  again and update `tests/fixtures/golden/MANIFEST.json` (bytes + sha256), or the workbook comparison under `PARITY_PYTHON_DB` fails.
