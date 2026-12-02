# Reviewer — group C (phase 03 + 04), diff e91c773..503b0ff

Verdict DONE_WITH_CONCERNS, 9.0/10, 0 critical. Not auto-approved. (Persisted by controller.)
Checks price/naming/content match Python 1:1 incl. rare branches (Nesting, wreath CP, Grand/Gilded, VB/PA mixed, offline Flash Sale downgrade, peer ties, by_age, bundleParts, N3–N7, D1–D3). Parity honest: 6 fields compared as strings, no normalisation, missing/extra asserted empty, allowed-diffs empty; reproduced 140,369/140,369, 0 diffs. tsc/eslint clean, 3102 tests.

## High
- W1 Odoo loader/validator load whole workbook (odoo-rows.ts:24-37, odoo-validate.ts:49-53): 6 MB → 795 MB RSS, 2.3 s; blocks event loop in a route; zip bomb possible. Options: validate in worker job; zip central-directory uncompressed-size guard + single-flight; SAX parse.
- W2 TypeError treated as transport error (retry-math.ts:10-13, polite-client.ts:132,174-175): invalid secret header value appears in Node's error message → FetchError text → job error/DB/UI; plus 5 retries/62 s. Validate header at load (generic message), narrow isTransportError to undici 'fetch failed'/cause + Timeout/Abort, build URL/headers outside retry try; leak test.
- W3 parseOrThrow throws TypeError (product-normalize.ts:19,49-53) — escapes Python catch lists; tags/id Zod too strict. Throw FetchError subclass; loosen; phase 05 skips+records bad item.

## Medium
- W4 storefront.ts:64 missing list key → [] silently; phase 05 catalog refresh must treat 0 products as failure (prefer throw when key absent).
- W5 polite-client.ts:122 path not required to start with '/'; handles not validated/quoted (storefront.ts:76-85) → host/path/log injection. Guard + handle regex at API boundary.
- W6 order-dependent outputs (naming/index.ts:65, license.ts:48-102, wreath-nesting.ts:41, spelling-recipient.ts:40) — Python also hash-ordered; golden unaffected. Sort deterministically; python-db-reader.ts:55 needs ORDER BY rowid.
- W7 odoo-source.ts:24 absolute path + library cause in errors[] → basename + generic cause.
- W8 word-list.ts:25 uses process.cwd(); use getProjectRoot(); tracing for assets/rules in packaging.
- W9 lib/checks/py-repr.ts imported by fetch/sources → cycle; move to lib/py-compat/py-repr.ts.
- W10 parity limits: CI runs sample only (indexes proven only locally); DB-reader run needs PARITY_PYTHON_DB; JSON.parse loses int/float in golden inputs; add allowed-diffs-empty guard test; 0 golden rows for some branches (covered by ported pytest).

## Low
S1 Retry-After HTTP-date → 15 s (Python parity); S2 cache key excludes origin; S3 literal NBSP in regex →  ; S4 flash_sale_badge float repr; S5 no body-size cap; S6 secret header over plain http to non-loopback; S7 exceljs unmaintained; S8 leading blank rows; S9 non-string SKU keys.

## Notes for phase 05
One Storefront/PoliteClient per job (limited flag per instance); stop job on RateLimited; empty-catalog guard; Odoo load in file order; handle validation at API.
