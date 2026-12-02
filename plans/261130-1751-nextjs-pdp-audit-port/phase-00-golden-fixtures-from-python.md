---
phase: 0
title: "Golden fixtures từ bản Python"
status: completed
priority: P1
effort: 6h
depends_on: []
parallel_group: A
test_policy: "fixture export tự kiểm (re-run 2 lần ra cùng hash); không có TS logic"
---

# Phase 00 — Golden fixtures từ bản Python

## Context Links
- Bản vẽ: `PDP Audit – Bản vẽ app.html` → mục "Chuyển đổi" bước 0, "Điểm dễ lệch khi đổi Python sang JS"
- Python: `lovepop-pdp-audit/audit/{pipeline.py,checks/runner.py,signoff.py,checks/image_desc.py,fetch/parse.py,fetch/odoo.py,holidays.py,seasons.py,export.py}`
- Report: `plans/reports/review-261130-1706-nextjs-blueprint-vs-python-tool.md` (mục 5.3 parity harness)
- Venv chạy được trên Mac: `/private/tmp/claude-759427266/-Users-dang-xuan-thang-Desktop-Lovepop-audit/c202ff49-ac4d-453e-833d-7ebeb8017168/scratchpad/venv/bin/python` (hoặc `uv venv -p 3.12` + `requirements.txt`)

## Overview
Trước khi viết dòng TS nào: chụp lại input + output thật của bản Python thành fixture cố định, chạy lại được. Đây là "đáp án" cho phase 02 (py-compat), 03 (parse), 04 (parity), 06 (migrate), 09 (image fingerprint).

## Key Insights
- DB thật chỉ có kết quả cho **1.581 sp đã scan** (~27K dòng = 1.581 × 17). Chỉ so với dòng cũ là thiếu độ phủ → chạy lại checker Python trên **toàn catalog ~8.256 sp** (offline, không fetch) để có ~140K dòng đáp án.
- Kết quả cũ trong DB có thể tính bằng rule cũ hơn → golden phải lấy từ **lần chạy lại** trên bản sao DB, không lấy dòng cũ.
- `name_spelling` hiện 0 hit, `desc_spelling` 26 hit → quá ít. Xuất thêm `unknown()` cho mọi token title/mô tả toàn catalog.
- `signoffs` = 0 dòng → fingerprint Done không có đáp án thật; phải sinh snapshot tổng hợp (float `19.0`, `None`, Unicode, list ảnh, ™/®, `default=str`).
- `image_checks` 742 dòng, cả 742 có fingerprint → đáp án thật cho `content_fingerprint` (16 ký tự).
- Cache HTTP đặt tên bằng `sha1(path)` → muốn lấy mẫu HTML phải tính lại sha1 của path đã biết (`/`, `/collections/<h>`, `/products/<h>`, `/products/<h>.js`).
- pyspellchecker 0.9.1 (MIT) chỉ được dùng qua `unknown()` = `w.lower()` + `_check_if_should_check` + tra dict → xuất nguyên word list là có parity tuyệt đối.
- openpyxl phân biệt int/float, JS thì không → fixture phải ghi **kiểu Python** (`int`/`float`/`str`/`None`) của từng field số trong odoo + products.

## Requirements
- Không sửa gì trong `lovepop-pdp-audit/`. Chỉ đọc; chạy trên **bản sao** `audit.db` (copy vào scratchpad).
- Script nằm ở app mới: `pdp-audit-web/scripts/python/`, import package `audit` bằng `PYTHONPATH=../lovepop-pdp-audit`.
- Output xác định (deterministic): sort theo key, JSONL, chạy 2 lần cho cùng sha256.
- Fixture chứa dữ liệu Odoo nội bộ → bộ lớn **không commit** (`tests/fixtures/golden/large/` gitignored, tái tạo bằng script); bộ nhỏ chọn tay commit được.

## Architecture
```
audit.db (copy) ──► export-check-golden.py ──► check-results.jsonl   {sku, handle, check_item, status, reason, site_value, rule_text, basis, detail}
                 └► export-check-inputs.py ──► product-inputs.jsonl  {product dict, odoo dict, python_types}
                                              index-stats.json       (peer groups, name index, license brands)
image_checks ─────► export-fingerprints.py ─► image-fingerprints.jsonl {handle, sku, snap, fp16}
synthetic snaps ──► export-fingerprints.py ─► signoff-fingerprints.jsonl {snap_python_repr, json_dumps_text, sha256}
pyspellchecker ───► export-spelling.py ─────► assets/spelling/pyspellchecker-en-0.9.1.json.gz + longest_word_length
                                              spelling-hits.jsonl {sku, field, token, unknown}
data/cache/http ──► export-html-samples.py ─► html-samples/<kind>/<name>.html + parsed.json (output parse_* của Python)
odoo xlsx ────────► export-odoo-parse.py ───► odoo-parse.jsonl (+ warnings.json, row counts)
seasons/holidays ─► export-season-golden.py ► season-golden.json (RuleProvider offline, các "today" cố định)
export.py ────────► export-excel-shape.py ──► excel-shape.json (sheet, header, width, fill, freeze, autofilter)
pytest ───────────► pytest --collect-only -q ► pytest-ids.txt (249 node id)
pyhelpers ────────► export-pycompat-cases.py ► pycompat-cases.json (casefold, NFC, \b/\w regex, Counter tie, float repr, sorted casefold)
```

## Related Code Files
Tạo (owner phase 00): `pdp-audit-web/scripts/python/{export-check-golden,export-check-inputs,export-fingerprints,export-spelling,export-html-samples,export-odoo-parse,export-season-golden,export-excel-shape,export-pycompat-cases,run-all}.py`, `scripts/python/README.md`, `tests/fixtures/golden/**`, `assets/spelling/**`.
Sửa: không. Xoá: không.

## Implementation Steps
1. `mkdir pdp-audit-web/{scripts/python,tests/fixtures/golden,assets/spelling}`; copy `audit.db` sang scratchpad (dùng `sqlite3 audit.db "VACUUM INTO '<scratch>/audit-golden.db'"`).
2. `pytest --collect-only -q` trong `lovepop-pdp-audit/` → `pytest-ids.txt`; xác nhận đúng 249 id.
3. `export-check-inputs.py`: với mỗi sp catalog, dựng dict bằng chính `data._product_dict`/`product_row` + odoo dict; ghi kèm `python_types` cho field số.
4. `export-check-golden.py`: dựng checker bằng `runner.build_price_checker/build_name_checker/build_description_checker` trên DB copy; chạy cho (a) toàn catalog, (b) 1.581 sp đã scan (có field PDP HTML). Xuất mọi field CheckResult, `basis`/`detail` dump bằng `json.dumps(sort_keys=True, ensure_ascii=False)`.
5. `export-fingerprints.py`: 742 image fp (tính lại + so với giá trị lưu, báo số khớp); ≥50 snapshot Done tổng hợp phủ float/None/Unicode/list/bool + text `json.dumps` thô để TS so byte.
6. `export-spelling.py`: xuất `spell.word_frequency.dictionary` keys (sau load, đã lower) + `longest_word_length`; xuất `unknown()` cho từng token mà `naming.spelling`/`content.spelling` đem tra (gọi đúng tokenizer Python). Kèm LICENSE MIT của pyspellchecker.
7. `export-html-samples.py`: tính sha1 path cho home, ≥10 collection page (có/không grid, có bubble), ≥30 PDP (Flash Sale có/không, Personalize có/không), ≥10 `.js`; giải nén ra `.html/.json`; chạy `parse_collection_grid_config`, `parse_collection_bubbles`, `parse_pdp_html`, `site_link_handles`, `normalize_product(_js)`, `parse_description` → `parsed.json`.
8. `export-odoo-parse.py`: chạy loader trên `Product_product.template_2026-11-11.xlsx` → snapshot sp (sku, mọi field mapped, components), warnings, count Active+Online.
9. `export-season-golden.py`: `RuleProvider` + các `today` cố định (2026-11-30, 2026-07-01, 2027-01-20, 2027-04-15) → upcoming list, Part A match cho từng collection title/handle.
10. `export-excel-shape.py`: build workbook 1 collection → mô tả cấu trúc (không so byte file).
11. `export-pycompat-cases.py`: bảng case cho casefold (ß, ﬁ, Σ), NFC, regex `\b`/`\w` của từng regex trong naming/content/price, `Counter.most_common` hoà, `repr(float)`, `sorted(key=str.casefold)`, `float(word)` cho token lạ (`1_000`, `inf`, `١٢`).
12. `run-all.py` chạy hết, in sha256 từng file; chạy 2 lần, so hash.

## Todo List
- [x] Copy DB, collect 249 pytest id
- [x] Inputs + golden check results (catalog + scanned)
- [x] Image + signoff fingerprints (53 snapshot tổng hợp)
- [x] Spelling word list + hits
- [x] HTML samples + parsed (41 PDP, 13 collection, 12 js, 22 synthetic; thiếu mẫu thật, xem Kết quả)
- [x] Odoo parse, season, excel shape, pycompat cases
- [x] run-all deterministic (2 lần cùng hash)

## Success Criteria
- `pytest-ids.txt` = 249 dòng.
- Golden ≥ 8.000 sp × 17 check; tập 1.581 sp scan có trạng thái tái tạo được.
- 742/742 image fingerprint tính lại = giá trị lưu (nếu lệch: ghi rõ handle, không phải lỗi port).
- Chạy `run-all.py` 2 lần → sha256 giống hệt.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Golden phụ thuộc thời gian (checked_at, "today") | TB | Cao | Bỏ timestamp khỏi so sánh; cố định `today` qua tham số |
| Python ghi vào DB khi chạy check | Cao | Thấp | Chỉ chạy trên bản sao; DB gốc mở read-only |
| Fixture lộ dữ liệu Odoo | TB | TB | `large/` gitignored; chỉ commit mẫu nhỏ đã chọn |
| Cache HTTP thiếu loại trang cần | Thấp | TB | Báo thiếu; P03 bổ sung bằng mẫu khi worker chạy thật |

## Security Considerations
Không đưa doanh thu (`data/metrics/`) vào fixture. Không gửi dữ liệu ra ngoài. DB gốc chỉ đọc.

## Next Steps
Mở khoá phase 02 (pycompat cases, pytest ids), 03 (HTML/odoo), 04 (parity), 06 (fingerprint/migrate), 09 (image fp).

## Kết quả (30/11) — completed
- Đã xác minh (tester-261130-2000, tester/reviewer-261130-2100 ở d375e45): 249 pytest id khớp commit; 140.369 dòng = 8.257 sp × 17; 742/742 fingerprint ảnh; `run-all --twice` 246 file cùng sha256; fixture regenerate byte-identical; MANIFEST 66/66, không có mục nào trong `large/`.
- Tiêu chí chưa đạt đủ (không chặn phase 01–02):
  - Mẫu HTML thật thiếu Flash Sale PDP, bubble, collection không grid. Đang dùng 22 trang synthetic (đã công bố). Chỉ 387/1.581 sp scan có HTML PDP. Bổ sung ở phase 03 khi worker chạy thật.
- **Câu hỏi cho Vi:** golden `odoo_msrp` của `enchantingly-eerie-halloween-wreath-and-sentiment-set-for-niece` đổi PASS → FAIL so với kết quả lưu ngày 2026-11-17 (1/26.877 dòng đã scan). Vi xác nhận: đổi do rule mới (chấp nhận) hay do dữ liệu Odoo (cần sửa)?
