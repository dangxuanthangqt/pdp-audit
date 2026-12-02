---
phase: 4
title: "Port 17 check (price, naming, description) + runner + parity harness"
status: completed
priority: P1
effort: 20h
depends_on: [0, 2]
parallel_group: C
test_policy: "red-first: làm xanh test port price/naming/description; parity harness là gate cứng"
---

# Phase 04 — Port 17 check + parity harness

## Context Links
- Python: `audit/checks/{price.py (710), naming.py (507), content.py, model.py, runner.py}`, `audit/pipeline.py` (`check_products`), `audit/odoo_fields.py`
- Rules: `docs/business-rules/{PRICING,NAMING,DESCRIPTION}_RULES.md`, `rules/*.yaml`, `config/{settings,recipient_aliases}.yaml`
- Bản vẽ: "Quy tắc check" (bảng quyết định giá 8 bước, 17 check), "Bản đồ port", "Điểm dễ lệch"
- Fixture: `tests/fixtures/golden/{product-inputs.jsonl,check-results.jsonl,spelling-hits.jsonl,index-stats.json}`, `assets/spelling/`

## Overview
Port từng hàm, giữ thứ tự điều kiện, reason text tiếng Anh, ngưỡng (`old_sku_max` ≤5000, `wreath_new_min` ≥5000, D1 12 từ). Tách file <200 dòng theo bảng module ở phase 02. Dựng parity harness chạy toàn catalog so với golden P0.

## Key Insights
- 17 check: `price, price_signals, odoo_retail, odoo_msrp, odoo_compare_at` · `name_pattern, name_pack_hyphen, name_trademark, name_format, name_spelling, name_recipient, name_license, name_duplicate, name_odoo` · `desc_present, desc_cover_inside, desc_spelling`.
- Checker cần chỉ mục toàn cục: peer index (mode giá theo config+subtype+size+licence), name index (trùng title toàn catalog), license names (Active), license brand map. Tách **core thuần** (nhận products + odoo map + index) khỏi **builder** đọc DB → parity chạy được không qua DB mới.
- Parity đọc thẳng `audit.db` cũ (read-only) qua `lib/migrate/python-db-reader.ts` → map row thành `ProductRecord` giống `data._product_dict`. Phase 06 dùng lại reader này cho migrate (DRY).
- Chính tả: thay vì nspell (kết quả khác pyspellchecker), dùng **word list xuất từ pyspellchecker 0.9.1** (`assets/spelling/`) + port `unknown()`: `ensure_unicode` → `w.lower()` (không phải casefold) → `_check_if_should_check` (1 ký tự dấu câu, dài hơn `longest+3`, nan/inf, `float()` parse được) → tra Set. Parity 100% là kỳ vọng, không phải "tune". nspell chỉ là dự phòng nếu license/kích thước bị phản đối.
- Pitfall bắt buộc dùng py-compat: casefold, NFC, `\b`/`\w` Unicode, `Counter.most_common` hoà, `sorted(key=str.casefold)`, float repr trong reason (`$19` qua `money()`), so giá theo cent.

## Requirements
- Mỗi check trả `CheckResult` y hệt Python: status, reason, site_value, rule_text, basis (list), detail (dict).
- `runner.ts`: build checker từ rule + context; `runChecks(products, only?)`; `saveResults(sku, items, results)` (upsert `check_results` khoá SKU); `statusCounts`.
- `lib/matching/`: nối site↔Odoo theo SKU, skip-list (6 config) → bỏ hẳn, không có Odoo → các dòng "Not in Odoo export – cannot check"/MANUAL đúng như Python.
- Offline downgrade (bước 8 bảng giá): offline + Flash Sale chưa biết + FAIL + giá site ≠ Odoo → MANUAL.

## Architecture
```
ProductRecord + OdooProduct ─► matching (skip-list, not-in-odoo)
        └► CheckContext {priceRules, bundleRules, settings, peerIndex, nameIndex, licenseNames, licenseBrands, spell, descRules}
              ├► price/{precheck → variant → peer-bundle → decide} + odoo-cross (retail, msrp, compare_at) + price_signals
              ├► naming/{pattern N1, pack-hyphen N2, trademark N3, format N4, spelling N5, recipient N6, license N7, duplicate N8, odoo-name N9}
              └► description {D1 present, D2 cover/inside, D3 spelling}
        ─► CheckResult[] ─► runner.saveResults (Drizzle) | parity compare (JSONL)
```
Parity harness (`tests/parity/`): đọc `product-inputs.jsonl` hoặc `audit.db` copy → chạy core → so từng dòng (sku, check_item) với `check-results.jsonl` trên **mọi field** (status, reason, site_value, rule_text, basis, detail). Diff → `tests/parity/out/diff-report.md` nhóm theo check_item × loại lệch. Dòng lệch chỉ được chấp nhận nếu nằm trong `tests/parity/allowed-diffs.yaml` (mỗi dòng có lý do + người duyệt); mục tiêu: rỗng.

## Related Code Files
Tạo (owner 04): `lib/checks/price/{index,precheck,variant,peer-bundle,odoo-cross,price-signals,price-text}.ts`, `lib/checks/naming/{index,pattern,pattern-explain,trademark-format,spelling,recipient,license,duplicate,odoo-name,name-text}.ts`, `lib/checks/description.ts`, `lib/checks/spelling/{py-spellchecker,word-list}.ts`, `lib/checks/{context,runner,save-results}.ts`, `lib/matching/{join-site-odoo,skip-list}.ts`, `lib/migrate/python-db-reader.ts`, `tests/parity/{run-parity,compare-rows,report}.ts`, `tests/parity/allowed-diffs.yaml`.
Không sửa: `lib/checks/model.ts` (phase 02), `tests/unit/**` assertion.

## Implementation Steps
1. `python-db-reader.ts` (better-sqlite3 `readonly: true`) → `ProductRecord`, odoo map; test so với `product-inputs.jsonl`.
2. `context.ts`: build peer/name index + license maps; test so `index-stats.json`.
3. Price: port theo đúng thứ tự hàm Python, từng file nhỏ; làm xanh 57 hàm test price (+param).
4. Naming N1–N9; regex dùng `unicode-regex` helper; xanh test naming.
5. Spelling: load word list gz một lần (lazy), port `unknown()`; test với `spelling-hits.jsonl` (100%).
6. Description D1–D3; xanh test description.
7. Matching + offline downgrade; runner + saveResults.
8. Parity harness: `npm run test:parity` → chạy catalog (~8.256 × 17) + tập 1.581 sp scan; xuất diff report; lặp sửa tới 0 diff.
9. Thêm suite price/naming/description/parity vào `vitest.required.ts`.

## Todo List
- [x] Reader DB cũ + context/index — `lib/migrate/python-db-reader.ts`, `lib/checks/context.ts`, `lib/checks/price/peer-index.ts`
- [x] Price (5 check) xanh — `lib/checks/price/*`; `tests/unit/price/**` trong required
- [x] Naming (9 check) xanh — `lib/checks/naming/*`; `tests/unit/naming/**` trong required
- [x] Spelling word-list parity 100% — `lib/checks/spelling/*`; `tests/parity/spelling-unknown.test.ts`
- [x] Description (3 check) xanh — `lib/checks/description.ts`; `tests/unit/description/**`
- [x] Matching, offline downgrade, runner — `lib/matching/*`, `lib/checks/runner.ts`, `save-results.ts` (khoá `handle`, check_item); downgrade MANUAL ở `price/index.ts`
- [x] Parity 0 diff chưa giải thích — local đầy đủ 140.369/140.369 dòng; CI chỉ chạy sample (xem phase 10)

## Success Criteria
- Test port price + naming + description: 100% xanh (đạt).
- Parity: **0 diff chưa giải thích** trên mọi dòng SKU×check, so cả 6 field (đạt; "SKU×check" đọc là handle×check theo follow-up group A).
- Spelling: `unknown()` TS = Python trên 100% token (đạt).
- Không file nào >200 dòng; `lib/checks` không import `lib/db` trừ `save-results.ts` (đạt theo reviewer; `polite-client.ts` ở phase 03 là ngoại lệ đã ghi).

## Kết quả và sai lệch đã ship (group C, SEALED 9.5, 01/12)
Kết quả:
- Parity: 8.257 sản phẩm × 17 check = 140.369 dòng, 0 diff, 0 missing, 0 extra. Chạy local với `large/` và `PARITY_PYTHON_DB` (snapshot sha256 khớp MANIFEST). Các field so dạng chuỗi, không chuẩn hoá.
- CI: chỉ chạy sample (111 × 17), xanh. Full set và DB-reader chưa được CI bảo vệ (xem phase 10).
- `allowed-diffs.yaml` rỗng; có test guard (`allowed-diffs-empty.test.ts`).
- Chính tả: `unknown()` khớp Python trên 100% token (word list pyspellchecker 0.9.1).
- Regex động: 1.577 case khớp Python (`dynamic-regex.test.ts`).

Sai lệch (ghi lý do):
- `py-repr` chuyển sang `lib/py-compat/py-repr.ts` (không còn ở `lib/checks`), để fetch/sources không import checks (W9).
- Thứ tự xác định ở chỗ Python duyệt set/hash: N7 hits theo vị trí title rồi tên; occasion ties theo tên; spelling ties theo raw text; đọc Odoo `ORDER BY rowid` (W6). Golden không đổi.
- `odoo-fields.ts` thuộc phase 04 (xem phase 03).

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Regex Unicode lệch (\b, \w, casefold) | Cao | Cao | Helper py-compat + test từng regex với case P0 |
| Mode hoà / sort khác thứ tự | TB | Cao | `mostCommon` giữ thứ tự gặp; build index theo đúng thứ tự query Python (ORDER) |
| Float trong reason/detail (`19.0`) | TB | TB | So giá theo cent; detail dump qua `pyJsonDumps` khi so |
| Phát hiện bug Python lúc port | TB | TB | KHÔNG sửa âm thầm: giữ hành vi, ghi `docs/decisions/python-bugs-found.md` để Vi duyệt sau parity |
| Parity chậm (140K dòng) | Thấp | Thấp | Chạy ngoài suite unit, có `--only <check>` |

## Security Considerations
Reader mở DB cũ read-only. Output parity (chứa dữ liệu Odoo) ghi vào `tests/parity/out/` gitignored.

## Next Steps
Mở khoá 05 (scan dùng runner), 06 (fingerprint/review dùng model + reader).

## Follow-ups from group A review
Nguồn: reviewer-261130-2100 (fix round 2). Owner: implementer nhóm C. Done khi: parity xanh với khoá mới và không còn chỗ nào dùng sku làm khoá kết quả.
- Đoạn này thay dòng 32 ("upsert khoá SKU"): `saveResults(handle, items, results)`, upsert khoá (handle, check_item).
- Parity (dòng 45) so theo (handle, check_item). Fixture đã theo handle, không cần map khoá. Dòng 73 "SKU×check" đọc là handle×check.
- Khớp site↔Odoo vẫn theo SKU. Sản phẩm không có SKU (NULL) không khớp Odoo nào → sinh dòng "Not in Odoo export – cannot check"/MANUAL như Python; kết quả vẫn lưu theo handle.
Trạng thái: đã xong (group C, parity xanh với khoá handle; `save-results.ts` upsert theo (handle, check_item)).

## Follow-ups from group B review (đã xong)
Owner: implementer nhóm C. Done: đạt.
- `difflib` cho naming best-pattern/char_diff — có `lib/py-compat/difflib.ts`.
- `slice()` mảng rule đã frozen trước sort/push.
- Parity test regex động `naming.py:224`, `price.py:458` — có.
- Số chi tiết bọc `PyFloat` — có.

