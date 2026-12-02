---
phase: 2
title: "Rules YAML + Zod, contracts, py-compat, port 249 pytest sang Vitest (red)"
status: completed
priority: P1
effort: 12h
depends_on: [0, 1]
parallel_group: B
test_policy: "red-first: 249 test port trước logic; py-compat xanh ngay trong phase này bằng fixture P0"
---

# Phase 02 — Rules, contracts, py-compat, test port

## Context Links
- Bản vẽ: "Giữ nguyên tuyệt đối", "Điểm dễ lệch khi đổi Python sang JS", "Chuyển đổi" bước 1–2
- Python: `lovepop-pdp-audit/data/rules/*.yaml`, `config/*.yaml`, `audit/yamlio.py`, `audit/config.py`, `audit/odoo_fields.py`, `audit/checks/model.py`, `audit/views.py` (shape dict), `tests/*.py` + `conftest.py`
- Docs nghiệp vụ: `lovepop-pdp-audit/docs/{PRICING,NAMING,DESCRIPTION}_RULES.md, SEASONS.md, UI_SPEC.md, IMAGE_DESC_CHECK.md`
- Fixture: `tests/fixtures/golden/{pytest-ids.txt,pycompat-cases.json}`

## Overview
Đặt nền chung cho mọi phase sau: rule file (copy nguyên), schema Zod, kiểu domain, model kết quả, contract read-model cho UI, thư viện py-compat (các hàm bắt chước Python), và toàn bộ 249 test Python port sang Vitest — đỏ cho tới khi phase sở hữu logic làm xanh.

## Key Insights
- 249 test đến từ 165 hàm `def test_` + parametrize → phải đếm theo **node id** trong `pytest-ids.txt`, không theo số hàm.
- Phân bố: price 57 hàm, naming 20, seasons 21, web 11, storefront 10, description 9, image_desc 9, parse 8, live_grid 8, data 4, bubbles 4, odoo 4.
- JS không phân biệt int/float → `py-compat/json-dumps.ts` cần số có đánh dấu kiểu: dùng class `PyFloat` (hoặc schema field→kiểu) để in `19.0`.
- Python `float(word)` chấp nhận `1_000`, `inf`, `nan`, chữ số Unicode → cần `isPyFloatParsable` riêng cho spelling.
- `\b`/`\w` Python là Unicode → helper `uWordBoundary`, `uWordChar` dựa `\p{L}\p{N}_` + lookaround, cờ `u`.
- Contract read-model (`lib/views/types.ts`) chốt ở đây để phase 08 dựng trang song song với 05/06.

## Requirements
- Copy byte-nguyên `data/rules/*.yaml` → `rules/`, `config/*.yaml` → `config/`. Không sửa cấu trúc, không format lại.
- Zod schema cho từng file; load fail → lỗi rõ tên file + path key.
- `lib/checks/model.ts`: 6 status, `SEVERITY` (FAIL, MANUAL, NO_REFERENCE, PENDING, PASS, SKIPPED), `CheckResult`, `money()` (`$19`, `$19.50`, `$1,234`), `samePrice()` so theo cent.
- `lib/domain/`: `ProductRecord`, `OdooProduct` (mọi field theo `odoo_columns.yaml`), `CheckItem` union (17 key + `image_desc` + `season_gap`), `SKIP_CONFIGURATIONS`.
- py-compat: `casefold`, `nfc`, `normQuotes` (cùng bảng thay ngoặc), `pyJsonDumps(value, {sortKeys, ensureAscii:false, separators: [', ', ': ']})`, `pyFloatRepr`, `mostCommon` (hoà → gặp trước thắng), `sortedCasefold` (ổn định), `isPyFloatParsable`, `pyStrLower` (khác casefold!), regex helpers.
- Test port: mỗi test Vitest có tiêu đề bắt đầu bằng node id gốc, vd `[py:tests/test_price.py::test_wreath_new[LP5001]]`; `tests/port-map.json` = node id → file Vitest.

## Architecture
```
rules/*.yaml, config/*.yaml ─► lib/rules/load-rule-file.ts (yaml.parse + Zod) ─► typed RuleSet (cache theo mtime)
lib/py-compat/* ─► dùng bởi checks (04), signoff/image fingerprint (06/09), fetch parse (03)
lib/views/types.ts (Zod DTO) ─► UI pages (08) + read models (06)
tests/unit/<area>/*.test.ts ─► import module theo đường dẫn chốt trong bảng dưới
```
Bảng module đích (chốt để test import đúng chỗ):
| Python | TS |
|---|---|
| checks/price.py | `lib/checks/price/{index,precheck,variant,peer-bundle,odoo-cross}.ts` |
| checks/naming.py | `lib/checks/naming/{index,pattern,trademark-format,spelling,recipient,license,duplicate,odoo-name}.ts` |
| checks/content.py | `lib/checks/description.ts` |
| fetch/parse.py, storefront.py, http.py | `lib/fetch/{html-parse,storefront,constructor,polite-client}.ts` |
| fetch/odoo.py, odoo_fields.py | `lib/sources/{odoo-file,odoo-fields}.ts` |
| data.py (live grid, bubbles) | `lib/scan/{live-grid,bubbles,catalog,members-offline}.ts` |
| holidays.py, seasons.py | `lib/season/{holidays,seasons}.ts` |
| checks/image_desc.py | `lib/image-check/{select,manifest,import,fingerprint}.ts` |
| web/app.py routes | `app/api/**/route.ts` (test gọi handler trực tiếp) |

## Related Code Files
Tạo (owner 02): `rules/*.yaml`, `config/*.yaml`, `docs/business-rules/*.md` (copy docs Python để có spec cạnh code), `lib/rules/{load-rule-file,schemas-price,schemas-naming,schemas-description,schemas-config}.ts`, `lib/domain/{product,odoo-product,check-items,skip-configurations}.ts`, `lib/checks/model.ts`, `lib/views/types.ts`, `lib/py-compat/{casefold,json-dumps,py-float,unicode-regex,most-common,sorting,quotes}.ts`, `tests/unit/**`, `tests/helpers/{memory-db,builders}.ts`, `tests/port-map.json`, `scripts/check-port-map.ts`, `vitest.required.ts`.

## Implementation Steps
1. Copy YAML (so sha256 nguồn/đích); viết Zod schema từ cấu trúc thật; test load từng file.
2. `lib/domain` + `model.ts` + `SEVERITY`; test `money`, `samePrice`.
3. py-compat: viết test từ `pycompat-cases.json` trước, rồi code tới xanh. `pyJsonDumps` phải tái tạo đúng text trong `signoff-fingerprints.jsonl` (sha256 khớp 100%).
4. `lib/views/types.ts`: DTO cho dashboard, collection listing (product row + per-check row + review + signoff + image), product detail, season, mismatches, jobs, data status — dựng từ shape dict trong `views.py`.
5. Port `conftest.py` → `tests/helpers/` (DB in-memory với schema Drizzle, builders sp/odoo).
6. Port 12 file test, **giữ nguyên** input, expected, reason text. Parametrize → `it.each` với id giữ nguyên.
7. `scripts/check-port-map.ts`: đọc `pytest-ids.txt`, grep tiêu đề `[py:…]` trong `tests/unit`, fail nếu thiếu/thừa.
8. `vitest.required.ts`: danh sách suite bắt buộc xanh (lúc này: rules, py-compat, model). Phase sau thêm suite của mình khi xanh.

## Todo List
- [x] Copy rule/config YAML + docs nghiệp vụ (9 YAML sha256 khớp Python; 7 file docs trong `docs/business-rules/`)
- [x] Zod schema + loader + test (`lib/rules/*`, `tests/unit/rules/*`)
- [x] Domain types, model.ts (`lib/domain/*`, `lib/checks/model.ts`)
- [x] py-compat + test từ fixture (xanh; có thêm difflib, html-unescape)
- [x] Contract read-model `lib/views/types.ts`
- [x] Port 249 test (đỏ) + port-map check (249/249, 0 thừa)

## Success Criteria
- `check-port-map` báo 249/249 node id có test tương ứng, 0 thừa.
- `npm test` (required) xanh; `npm run test:ported` chạy được, số đỏ = số chưa có logic.
- sha256 YAML đích = nguồn; 100% case pycompat + signoff fingerprint khớp.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Port test "dịch lại" làm lệch expected | TB | Cao | Copy literal expected; review diff test với file Python cạnh nhau |
| Test Python dùng monkeypatch/httpx MockTransport | Cao | TB | Thiết kế DI tương đương (inject fetch/sleep/clock) — ghi vào contract |
| Contract view thay đổi sau này | TB | TB | Zod DTO versioned; thay đổi phải báo owner phase 08 |

## Security Considerations
Docs copy không chứa dữ liệu doanh thu. Rule YAML không chứa secret.

## Next Steps
Mở khoá 03, 04 (song song), 08 (dựng trang theo contract).

## Kết quả và sai lệch đã ship (01/12)
- Đã xác minh (reviewer fix-round tại b4cc49f, verdict SEALED 9.6; tester ở ec7e9ac): tsc 0, eslint 0, `npm test` 1218/1218, build ok, `check:port-map` 249/249 (0 thừa/trùng/thiếu), `test:ported` 249 đỏ và tất cả là `NotImplementedYet`, golden pycompat và 53 fingerprint signoff xanh.
- Differential vs CPython 3.12.9: difflib 3.600 input × 2 chế độ, html.unescape 4.000, json.dumps indent=2 1.500 → 0 diff.
- Đã ghi tài liệu, không phải lỗi: `re.IGNORECASE` với İ/ı; Unicode 15 (Python) vs 17 (Node) (`docs/design-system.md`).
- Số test đỏ theo phase, đếm từ `tests/port-map.json` (brief ghi 03:34 · 04:150 · 05:52 · 06:8 · 09:5, không khớp; reports không có bảng theo phase nên lấy số từ port-map): **03: 29 · 04: 150** (naming+price 141 + description 9) **· 05: 50 · 06: 11 · 09: 9**. Tổng 249.
- Quyết định đã ship:
  - W4: schema YAML strict; `loadAllRules()` trả lỗi có tên file + key path, không throw; `RuleErrorsPanel`; `app/error.tsx`.
  - Rule value deep-frozen, cache theo mtime/ctime/size/inode: port phải copy trước khi sửa.
  - Job wire shape snake_case, lấy từ contract `Job` (`lib/views/types.ts`, `lib/ui/job-snapshot.ts`); `JOB_STATUSES` một nguồn ở `lib/domain/job-status.ts`.
  - `check:port-map` có trong npm scripts và CI (`.github/workflows/ci.yml`).
  - Quy tắc `_rule` trong port-map: đổi assertion chỉ khi có bằng chứng Python song song, ghi vào `_deviations`.
- Scope drift (ngoài plan gốc):
  - `difflib`, `html-unescape` + `html5-entities.json`. Lý do: W3, fixture có sẵn 11 + 57 case. Chi phí: một file data lớn, thêm test.
  - `deep-freeze`, `load-all-rules`, `rule-sets`, `RuleErrorsPanel`, `app/error.tsx`. Lý do: W4. Chi phí: trang chưa gọi `loadAllRules()` và chưa có `global-error.tsx`, chuyển sang phase 08.
- Còn mở: không có việc nào trong phạm vi phase 02; các follow-up cho phase sau nằm trong `plan.md`.
