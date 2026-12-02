# Phase 05 — Kiểm tra chéo trên mô hình (cả bộ và một đơn vị)

## Context Links
- Phase 01 (`RuleIssue`, catalog, DSL `params`), 02 (mô hình, slug), 04 (dữ liệu thật qua bộ nhập)
- `lib/domain/skip-configurations.ts`, `lib/checks/price/{variant,peer-mode}.ts`; chặn job: `lib/jobs/{job-deps,enqueue}.ts`

## Overview
Priority P2 · pending · 6h. Hai hàm, đều chỉ nhận mô hình `StandardRuleSet = { catalog (repo), data (DB) }`, không nhận file hay DB:
- `validateRuleSet(model) → RuleIssue[]` — cả bộ (nạp, trang Quy tắc).
- `validateUnitChange(model, unitKey, candidate) → RuleIssue[]` — điều một nút "Lưu" sau này cần: parse `candidate` bằng schema của đơn vị; nếu hợp lệ thì thay đơn vị đó trong một bản sao của mô hình (đơn vị mới: thêm; `candidate = null`: xoá), chạy `validateRuleSet`, rồi **chỉ trả các lỗi có `unit` = đơn vị đó hoặc kiểm tra chéo có liên quan tới nó** (ví dụ `DUPLICATE_CONFIGURATION` với hồ sơ khác, `CATALOG_PARAM_DANGLING` khi xoá khoá shared đang được tham chiếu). Chạy lại cả bộ là đủ rẻ (72 hồ sơ). Mỗi kiểm tra chéo khai báo các đơn vị nó chạm (`related: unitKey[]`) để lọc được.
Chưa nối runtime (phase 06 nối).

## Key Insights
- **Nguyên tắc chặn** (red-team W7): tới cutover, Python là nguồn và Python chạy được với mọi chỗ "bất thường" dưới đây; app không được từ chối kiểm tra khi Python vẫn chạy. Vì vậy chỉ chặn khi **không dựng được đầu vào checker một cách xác định**. Mọi thứ khác là cảnh báo (hiện ở trang Quy tắc).
- Phase 09 (cutover) nâng một số cảnh báo thành lỗi chặn (khi quy tắc được sửa trong app, không còn Python làm lưới).
- Trùng mẫu tên giữa các loại là hợp lệ (loại lấy từ Odoo) → cảnh báo, bỏ qua khi dùng chung `pattern_set`.

## Requirements
| Code | Tới cutover | Sau 09 | Điều kiện |
|---|---|---|---|
| schema của đơn vị | **chặn** | chặn | đơn vị sai khoá/kiểu (dữ liệu từ DB hoặc `candidate` của `validateUnitChange`) |
| `RULE_SCHEMA_TOO_NEW` / `RULE_SCHEMA_UNKNOWN` | **chặn** | chặn | dòng có phiên bản mới hơn bản app / không có đường nâng cấp (phase 02, 03) |
| `ODOO_COLUMN_REQUIRED_MISSING` | **chặn** | chặn | bảng cột thiếu `record_id`, `bundle_component_sku` hoặc `bundle_component_qty` — **đúng các khoá Python đọc bằng `ix[...]`** (`audit/fetch/odoo.py:90,102,104`, thiếu → KeyError) (quyết định controller: khớp Python 1:1) |
| `ODOO_COLUMN_FIELD_MISSING` | cảnh báo | cảnh báo | thiếu trường khác trong `ODOO_RECORD_FIELDS` (`lib/domain/odoo-product.ts`); Python chỉ ra `null`/cảnh báo (thiếu `sku` → mọi dòng bị bỏ với cảnh báo "Product without SKU skipped") |
| `ODOO_COLUMN_DUPLICATE_HEADER` | cảnh báo | chặn | hai trường lô-gic trỏ cùng một tiêu đề cột (Python vẫn chạy) |
| `SEASON_DUPLICATE_OCCASION` / `CHILDREN_DUPLICATE_PARENT` | **chặn** | chặn | trùng khoá (file YAML cũ không thể trùng vì `uniqueKeys`; mô hình là danh sách nên phải kiểm) |
| `SEASON_DATE_RULE_INVALID` | cảnh báo | cảnh báo | `fixed`/`range`/`rule` không đọc được bằng chính bộ đọc ngày của `lib/season/date-rules.ts` (hôm nay chỉ làm dịp đó không có ngày, không chặn — giữ đúng hành vi) |
| `SEASON_OCCASION_ALSO_EXCLUDED` | cảnh báo | cảnh báo | một dịp vừa ở `occasions` vừa ở `excluded` |
| `CHILDREN_DUPLICATE_HANDLE` | **chặn** | chặn | cùng một bubble hai lần dưới một parent, so **không phân biệt hoa thường** (`bubbles.ts:57` hạ chữ thường; khoá chính `collection_children(parent, child)` ở cả hai app nên trùng làm job catalog/mùa vụ hỏng — review phạm vi thêm W10). Dữ liệu thật không trùng |
| `DUPLICATE_LIST_VALUE` | cảnh báo | cảnh báo | giá trị trùng trong một danh sách chuỗi (Python chấp nhận; lịch sử ghi cả danh sách khi có trùng, phase 03) |
| `ODOO_COLUMN_DUPLICATE_FIELD` | **chặn** | chặn | một trường lô-gic khai hai lần (mô hình là danh sách nên phải kiểm) |
| `RULES_EMPTY`, `RULES_STALE`, JSON/schema hỏng trong DB | **chặn** | chặn | do nguồn DB / `ensureRulesCurrent` báo (phase 03, 04), có `unit` + `path` khi có |
| `DUPLICATE_CONFIGURATION` | **chặn** | chặn | 2 hồ sơ cùng `configuration` hoặc cùng `slug` (khoá DB đã chặn; giữ cho `validateUnitChange`) |
| `UNKNOWN_PATTERN_SET` | **chặn** | chặn | `name.pattern_set` không có |
| `COMPILED_SHAPE_INVALID` | **chặn** | chặn | kết quả biên dịch không qua schema cũ |
| `PACK_KEY_OVERLAP` | cảnh báo | chặn | trong hồ sơ, 2 gói cùng `size` + subtype trùng, hoặc gói không subtype đứng TRƯỚC gói có subtype (gói sau không bao giờ được chọn) |
| `CARD_BOUQUET_DUPLICATE` | cảnh báo | chặn | trùng `card`+`bouquet` |
| `SKIP_LIST_MISMATCH` | cảnh báo | chặn | `audited:false` ≠ `SKIP_CONFIGURATIONS` |
| `CATALOG_PARAM_DANGLING` | cảnh báo (test `npm test` đỏ) | như cũ | `params` trỏ mục/khoá/file không có |
| `UNUSED_PACKS` | cảnh báo | cảnh báo | gói trên hồ sơ không `method: pack` (Little Blooms) — chủ dự án yêu cầu báo mục không dùng |
| `UNUSED_SHARED_PARAM` | cảnh báo | cảnh báo | khoá shared không quy tắc active nào tham chiếu — như trên; **miễn** `odoo-columns` và `collection-children` (đầu vào của việc nạp dữ liệu, không phải quy tắc chấm), và 3 khoá vận hành của `seasons`: `lookahead_days`, `membership_max_age_hours`, `calendar_max_age_days` (review phase 01 W3). `seasons.excluded`: kiểm trong code ai đọc; nếu chỉ báo cáo giá trị Odoo mới (phase 07) dùng thì miễn kèm ghi chú, nếu không ai đọc thì để cảnh báo |
| `NAME_PATTERN_OVERLAP` | cảnh báo | cảnh báo | cùng mẫu tên ở 2 hồ sơ không qua `pattern_set` — chủ dự án yêu cầu |
| `NO_PRICE_RULE` / `NO_NAME_RULE` | cảnh báo | cảnh báo | hồ sơ audit thiếu mục giá/tên (sẽ ra `NO_REFERENCE`) |
| `PROFILE_UNGROUPED` | cảnh báo | cảnh báo | cấu hình mới chưa có nhóm (annotations tới cutover) |
| `PRICE_METHOD_RULE` | cảnh báo (test `npm test` đỏ) | như cũ | method dùng bởi một hồ sơ không có đúng 1 quy tắc active **`PRICE-REF-*`** với `applies_to.price_method` đó (phase 01; quy tắc khác như `PRICE-MAIN-SINGLE-ITEM-PACK`, `PRICE-MAIN-TITLE-VARIANT` được phép chung method — review phase 01 W1) |
| `NULL_PRICE_UNCONFIRMED` | thông tin (chỉ số đếm) | như cũ | giá `unknown` |
| `RULE_WITHOUT_DECISION` | thông tin (chỉ số đếm) | cảnh báo cho mục có `decided_on` ≥ ngày cutover | đơn vị/mục thiếu `decision` |
| `CONFIGURATION_WITHOUT_PROFILE` | chỉ trang Quy tắc | như cũ | cấu hình trong `odoo_products` không có hồ sơ (cần DB nên không phải kiểm khi nạp) |

Mỗi lỗi là `RuleIssue {severity, code, unit, path, message}` (phase 01): `unit` + `path` trỏ đúng ô (ví dụ `product-types/lovepop-card` › `price.packs[1].size`), `message` là câu EN ngắn nói cách sửa; `related` liệt kê đơn vị khác dính vào. Hiển thị: `formatIssue()`. Nơi lưu (file) chỉ thêm khi hiển thị, lấy từ `origins` của nguồn.

Không có quan hệ dữ liệu giữa mùa vụ và bubble nhập tay (đã đọc `config/seasons.yaml`, `config/collection_children.yaml`, `lib/season/**`, `lib/scan/bubbles.ts`: dịp khớp collection qua từ khoá trong handle, bubble theo handle cha) nên **không có** kiểm tra chéo giữa hai đơn vị này.

Bỏ theo review lần 2 S-2: `TITLE_KEYWORD_SHADOWED`, `MISSING_LICENSE_KEY` (ít giá trị), `UNKNOWN_VARIANT_KEY` (cần bản sao hằng của `variant.ts` + test riêng). Giữ các cảnh báo chủ dự án đã nêu: trùng/chồng mẫu tên, mục không dùng, tham chiếu treo.

**Đơn vị nào chặn việc gì** (quyết định controller 4, review W2/W9): mỗi đơn vị có kết quả riêng (phase 06). Việc nạp Odoo chỉ cần `shared/odoo-columns` không có lỗi **chặn của chính nó** (schema, `ODOO_COLUMN_REQUIRED_MISSING`, `ODOO_COLUMN_DUPLICATE_FIELD`); cảnh báo cột không bao giờ chặn nạp Odoo. Tương tự `shared/seasons` cho trang/job ngày lễ và `shared/collection-children` cho job catalog. Job kiểm tra (`scan`, `check`, `season` — `CHECKING_JOB_TYPES`, `lib/jobs/job-types.ts:57`) cần **toàn bộ** quy tắc không có lỗi chặn.

## Architecture
`lib/rules/standard/{validate-profiles,validate-references,validate-price-entries,validate-standard-rules,configurations-without-profile}.ts` (cái cuối nhận danh sách cấu hình, caller đọc DB). Mức chặn ở `lib/rules/standard/issue-severity.ts`: bảng `ISSUE_SEVERITY` (cột `untilCutover` / `afterCutover`) + hằng `RULES_SOURCE_OF_TRUTH: 'python-copies' | 'app'` (**phase 05 tạo** trong `issue-severity.ts`, phase 09 đổi giá trị — review phase 04 deviation e).

## Related Code Files
- Tạo: 6 file trên + `validate-unit-change.ts`; `tests/unit/rules/validate-standard-rules.test.ts` (mỗi code 1 ca, `tests/fixtures/rules-standard/`), `validate-real-rules.test.ts` (dữ liệu thật: 0 chặn; cảnh báo khớp `EXPECTED_WARNINGS`, gom theo code, có lý do).

## Implementation Steps
1. Validator thuần trên mô hình; mỗi kiểm tra trả `unit`, `path`, `related`. 1b. `validateUnitChange` + test: sửa 1 hồ sơ có gói trùng → chỉ lỗi của hồ sơ đó; đổi `configuration` trùng hồ sơ khác → `DUPLICATE_CONFIGURATION` có `related`; xoá khoá shared đang dùng → `CATALOG_PARAM_DANGLING`; schema sai → lỗi có `path` đúng trường. 2. Fixture mỗi code. 3. Chạy dữ liệu thật, ghi `EXPECTED_WARNINGS` (theo code + số lượng, không liệt kê 72 dòng). 4. Test "tới cutover các code nhóm 2 không chặn".

## Todo List
- [ ] Code kiểm + bảng mức
- [ ] Test từng code + dữ liệu thật
- [ ] `issue-severity.ts` + test "tới cutover nhóm 2 không chặn"

## Success Criteria
`npx vitest run --config vitest.required.ts tests/unit/rules/validate-` xanh; typecheck/lint sạch; `npm test` xanh; dữ liệu thật 0 lỗi chặn.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lỗi chặn bắn khi Vi sửa Python hợp lệ | L | H | Chỉ lỗi cấu trúc mới chặn (schema đơn vị, DB rỗng/hỏng, trùng cấu hình, pattern set lạ, biên dịch sai hình dạng); bộ nhập không sinh ra chúng |
| Cảnh báo thành nhiễu | M | L | Gom theo code; thông tin chỉ hiện số đếm |

## Rollback
Xoá file mới; chưa nối runtime.

## Security Considerations
Không I/O ngoài file quy tắc.

## Next Steps
Phase 06 nối vào `loadAllRules`; phase 07 hiển thị issue theo `unit` + `path`.

## Ghi chú từ phase 02 (đã làm, 2026-12-01)
- Thêm dòng `DUPLICATE_LIST_KEY` (**chặn**): trùng cỡ gói, giá MANUAL, chữ nhãn hiệu, người nhận — biên dịch đã từ chối; validator báo cùng mã.
- Dùng lại `uniqueKeyed`; `DUPLICATE_LIST_VALUE` so theo chữ (`"a"` và `{value:"a"}` là một).
- Mã đã có ở `rule-issue.ts`: `DUPLICATE_CONFIGURATION`, `SEASON_DUPLICATE_OCCASION`, `CHILDREN_DUPLICATE_PARENT`, `ODOO_COLUMN_DUPLICATE_FIELD`, `UNIT_SCHEMA_INVALID`; tiền tố `compiled/<file>` là nội bộ, không trỏ tới trang.

- Từ phase 03: thêm vào `ISSUE_SEVERITY` các mã `RULES_EMPTY`, `RULE_STORED_JSON_INVALID`, `RULES_VERSION_CONFLICT`, `RULES_NEED_UPGRADE`, `RULES_NO_PRODUCT_TYPES` (cảnh báo).
- Từ phase 04 (review W3): phase 05 sở hữu `lib/rules/import/validate-before-write.ts` — thay thân hàm bằng `validateRuleSet` (lỗi chặn → không ghi), giữ test đường từ chối trước khi ghi. `RULES_STALE`, `PROFILE_UNGROUPED` đã ở `rule-issue.ts`; thêm vào `ISSUE_SEVERITY`.
