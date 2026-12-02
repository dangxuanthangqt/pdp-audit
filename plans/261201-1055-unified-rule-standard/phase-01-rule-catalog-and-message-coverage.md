# Phase 01 — Catalog quy tắc + coverage nhẹ

## Context Links
- Checker: `lib/checks/price/*.ts`, `lib/checks/naming/*.ts`, `lib/checks/description.ts`; `lib/domain/check-items.ts`, `lib/domain/skip-configurations.ts`
- Spec (nguồn của `outcomes`): bảng kết quả trong `docs/spec/02` (§3 tiền kiểm, §4–10), `03` (N1–N9), `04` (D1–D3), `05` §8
- Golden: `tests/fixtures/golden/check-results-sample.jsonl` (1887 dòng, luôn có), `large/check-results.jsonl` (máy nghiệm thu)

## Overview
Priority P2 · pending · 5h (~42 mục + schema + validator + 3 test; ước lượng lại sau review phạm vi thêm). Viết tay danh mục quy tắc, mỗi quy tắc một mã. Không chép câu thông báo (ở code). Không đổi runtime. Catalog là **định nghĩa của lập trình viên trong repo**, gắn với code (quyết định 2026-12-01); Vi chỉ xem; ghi chú/quyết định của Vi cho từng quy tắc (bảng `rule_catalog_notes`) thuộc plan sau. **Cần phase 02** (kiểu `RuleIssue`, `decision` do 02 sở hữu, review CSDL W7); chạy song song với 03.

## Key Insights
- 17 check item + 2 dòng chỉ-xem. Một check item có thể do nhiều quy tắc sinh ra (`price`: 6 bước + 8 cách tính giá chuẩn).
- `status: active | disabled`. Logic ở code → `disabled` = đã gỡ khỏi code, giữ mã để không dùng lại; bắt buộc `code: removed`. `active` bắt buộc neo code thật.
- `outcomes` lấy từ **bảng kết quả của spec 02–04**, không viết theo trí nhớ (bài học: `odoo_msrp` có cả `MANUAL`, spec 02 §9.1 dòng 3; golden sample có 2 dòng).
- Golden sample đo 01/12 — cặp (check_item, status): `price` PASS/FAIL/NO_REFERENCE/MANUAL/SKIPPED; `odoo_msrp` PASS/SKIPPED/FAIL/MANUAL; `name_recipient` PASS/SKIPPED/FAIL/MANUAL; `name_format` PASS/MANUAL/FAIL/SKIPPED; `desc_*` PASS/MANUAL/SKIPPED; các item còn lại PASS/SKIPPED(+FAIL). Large có thể có thêm cặp.

## Requirements
- Mục: `id`, `title` (EN ngắn), `area` (`pre-check|price|name|description|season|image`), `check_items[]`, `order`, `purpose` (VI 1–2 câu; spec chép nguyên), `params[]`, `applies_to?`, `outcomes[]` = `{status, when}`, `code: <file>#<symbol> | removed`, `decision` (dạng chung `{decided_by, decided_on, source, note?}`, định nghĩa ở `lib/rules/decision-schema.ts` (phase 02), dùng cho MỌI đơn vị sửa được: quy tắc, hồ sơ, mục giá, mục danh sách chung), `status`. Mỗi quy tắc là một **đơn vị sửa được**, khoá `catalog/<ID>`. **Không có trường `spec`**: test phase 08 tìm tiêu đề spec chứa mã.
- Mã: `^(PRE|PRICE|NAME|DESC|SEASON|IMAGE)-[A-Z0-9]+(-[A-Z0-9]+)*$`, duy nhất.
- **DSL `params`** (review phạm vi thêm W12): `profile:<price|name|description>` (quy tắc đọc mục đó trong hồ sơ của sản phẩm) · `shared:<đơn vị>.<khoá cấp 1>` với `<đơn vị>` ∈ 8 tên `rule_shared` (`thresholds`, `title-keywords`, `naming`, `spelling`, `recipients`, `odoo-columns`, `seasons`, `collection-children`). Bỏ `config:` (không còn file cấu hình). Ví dụ `SEASON-GAP` dùng `shared:seasons.occasions`.
- **`applies_to`** (liên kết hồ sơ → quy tắc, trang phase 07 dùng): `{ price_method: <fixed|variants|by_pack_size|by_variant_keyword|wreath_age|nesting|pack|peer_mode> }` hoặc `{ audited: false }`. Quy tắc **áp dụng cho một hồ sơ** khi: có `applies_to.audited: false` và hồ sơ không audit; hoặc có `applies_to.price_method` bằng `price.method` của hồ sơ; hoặc không có `applies_to` và hồ sơ audit (mọi quy tắc chung). 8 `PRICE-REF-*` ↔ 8 method (1:1), `PRE-NOT-AUDITED` ↔ `audited: false`.
- Mã đề xuất: `PRE-NOT-AUDITED`, `PRE-FLASH-SALE`, `PRE-NOT-IN-ODOO`, `PRE-FLASH-UNKNOWN`; `PRICE-MAIN-{MULTI-VARIANT,NO-SITE-PRICE,NEW-CONFIG,SINGLE-ITEM-PACK,TITLE-VARIANT,TITLE-EDGE-CASE}`, `PRICE-COMPARE`, `PRICE-REF-{FIXED,VARIANTS,PACK-SIZE,VARIANT-KEYWORD,WREATH-AGE,NESTING,PACK,PEER-MODE}`, `PRICE-SIGNALS`, `PRICE-ODOO-{MSRP,RETAIL,COMPARE}`; `NAME-N1..N9`; `DESC-D1..D3`; `SEASON-GAP`, `IMAGE-DESC`.

```yaml
# rules/catalog/price.yaml — đối chiếu odoo-cross.ts#msrpCheck và spec 02 §9.1
- id: PRICE-ODOO-MSRP
  title: Odoo original price vs rule price
  area: price
  check_items: [odoo_msrp]
  order: 90
  purpose: Giá gốc trong Odoo phải bằng giá chuẩn của loại sản phẩm.
  params: [profile:price, shared:thresholds.old_sku_max]
  outcomes:
    - { status: SKIPPED, when: Gói/bundle/so theo nhóm cùng loại, hoặc không có giá chuẩn }
    - { status: MANUAL, when: Odoo thiếu giá gốc }
    - { status: PASS, when: Giá gốc bằng một trong các giá chuẩn }
    - { status: FAIL, when: Giá gốc khác giá chuẩn }
  code: lib/checks/price/odoo-cross.ts#msrpCheck
  decision: { decided_by: Vi, decided_on: 2026-11-12, source: "Port 1:1 từ Python (PRICING_RULES.md)" }
  status: active
- id: PRICE-REF-PACK
  title: Pack / bundle fixed price, else peer mode
  area: price
  check_items: [price]
  applies_to: { price_method: pack }
  # … outcomes theo spec 02 §6.7
```

## Architecture
`rules/catalog/{pre-check,price,name,description,season-image}.yaml` (file `season-image.yaml` chứa hai vùng `season` và `image`, khớp tiền tố mã `SEASON-`/`IMAGE-`) → `lib/rules/sources/yaml/read-catalog-yaml.ts` (file trong repo → `CatalogRule[]`; `loadAllRules` ghép ở phase 06) → `lib/rules/catalog/catalog-schema.ts` (schema MỘT quy tắc) → `validate-catalog.ts` (chỉ nhận `CatalogRule[]`, không biết file): mã duy nhất + định dạng; `check_items` ∈ `ITEMS`; mọi `AUTO_CHECK_ITEMS` có ≥1 quy tắc active; cú pháp `params`/`applies_to`; `disabled` ⇔ `code: removed`. Dùng kiểu `RuleIssue {severity, code, unit, path, message}` ở `lib/rules/rule-issue.ts` (phase 02): `unit` = khoá đơn vị (`catalog/PRICE-ODOO-MSRP`, `product-types/lovepop-card`, `shared/thresholds`), `path` = trường trong đơn vị (`price.prices.non_license`), `message` = câu EN cho người đọc; `formatIssue()` → `product-types/lovepop-card › price.prices.non_license: <message>`. Không có đường dẫn file: form sau này dùng `path` để báo lỗi đúng ô.

## Related Code Files
- Tạo: 5 file catalog; `lib/rules/catalog/{catalog-schema,validate-catalog}.ts`, `lib/rules/sources/yaml/read-catalog-yaml.ts`; `tests/unit/rules/{catalog-schema-and-validation,catalog-code-anchors,catalog-golden-coverage}.test.ts`.

## Implementation Steps
1. Với mỗi mục spec 02–04 (+05 §8): lấy bảng kết quả → `outcomes` (mọi trạng thái trong bảng); đối chiếu nhánh `checkResult` trong code; gom → mã, `order`, `applies_to`.
2. Schema + loader + validator.
3. Viết 5 file; `decision` từ comment Python/spec, không rõ thì `{decided_by: Python tool, source: "Port 1:1 từ Python"}`.
4. Coverage: mỗi cặp (check_item, status) trong golden (sample; + large khi có) có ≥1 quy tắc active cùng check_item với outcome cùng status.
5. Neo code: file tồn tại, có `function <s>` / `const <s>` / method `<s>(`.

## Todo List
- [ ] Bảng mục spec → mã → outcomes
- [ ] Schema, đọc YAML, validator
- [ ] 5 file catalog
- [ ] Test coverage + neo code

## Success Criteria
`npm run typecheck && npm run lint` sạch; `npx vitest run --config vitest.required.ts tests/unit/rules/catalog-` xanh (đã trong `npm test`); trên máy nghiệm thu coverage chạy cả large, 0 cặp thiếu.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Catalog lệch code khi checker đổi | M | M | Coverage + neo code trong `npm test`; spec ↔ catalog theo nội dung (phase 08, hai chiều trạng thái) |
| Coverage (check_item, status) thô | M | L | Chấp nhận; bước 1 lấy outcomes từ bảng spec |

## Rollback
Xoá file mới.

## Security Considerations
Chỉ đọc file trong repo.

## Next Steps
Phase 05 kiểm `params`/`applies_to`; phase 07 dựng liên kết; phase 08 đồng bộ nội dung với spec.

## Ghi chú khi làm (2026-12-01)
- Mã lỗi catalog (`CATALOG_*`) thêm vào `lib/rules/rule-issue.ts` (file phase 02, sửa cộng thêm, đã duyệt). Khoá đơn vị cho lỗi cả catalog / theo file nằm ở `lib/rules/catalog/` (không trùng `catalog/<ID>`).
- Phase 08: spec 03/04 thiếu SKIPPED "không có bộ kiểm chính tả" (N5, D3); câu NAME-N7 về ký tự cùng thương hiệu.
