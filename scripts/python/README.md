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

`run-all.py` collects the pytest ids (must be exactly 249), runs every `export-*.py`, prints sha256 per file and
writes `tests/fixtures/golden/MANIFEST.json`. `--twice` fails if any file differs between the two runs.

## Output

`large/` is gitignored (contains internal Odoo data; rebuild with `run-all.py`). Everything else is committed.

| File | Content | Used by |
|---|---|---|
| `pytest-ids.txt` | the 249 pytest node ids | phase 02 port map |
| `large/product-inputs.jsonl` (+ `product-inputs-sample.jsonl`) | exact input dict each checker sees (`product`, `odoo`) with `python_types` of int/float/bool leaves | 04 |
| `large/check-results.jsonl` (+ `check-results-sample.jsonl`) | fresh Python run over all 8,257 products x 17 checks; `basis`/`detail` as `json.dumps(sort_keys, ensure_ascii=False)` text; flags `scanned`, `in_catalog` | 04 parity |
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

## Known gaps (reported, not faked)

- The offline HTTP cache holds no Flash Sale PDP, no collection page with bubbles and no collection without a Constructor
  grid. `html-samples*/synthetic/` has hand-written pages for those cases (run through the real Python parsers); real
  samples must come from phase 03 when the worker runs.
- The 1,581 "scanned" products: only 387 have PDP HTML in the DB (`flash_sale` known); the rest run with `flash_sale=None`,
  exactly as the Python tool did.
