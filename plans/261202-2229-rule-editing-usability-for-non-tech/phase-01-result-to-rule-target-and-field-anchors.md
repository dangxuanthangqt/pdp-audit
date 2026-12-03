# Phase 01 — Từ kết quả tới quy tắc: bộ tìm đích + mở đúng ô

## Context Links
- Catalog: `pdp-audit-web/rules/catalog/*.yaml` (`check_items`, `params: [profile:…, shared:<unit>.<key>]`, `applies_to.price_method`), `lib/rules/catalog/{catalog-params,catalog-units,rule-applies-to}.ts`
- Kết quả: `lib/checks/model.ts` (`CheckResult.check_item`, trạng thái), `lib/views/types.ts` (`ProductRow.item`, `ProductView.configuration`)
- Slug hồ sơ: `lib/rules/standard/product-type-slug.ts`; route sửa: `components/features/rules-edit/rules-edit-routes.ts`
- Form: `components/features/rules-edit/fields/field-shell.tsx`, `profile/{profile-editor,issue-field-map}.tsx|ts`, `shared-units/shared-unit-editor.tsx`

## Overview
P1 · 6h · code xong, đã vào `main` (`d78e478`, 03/12/2026); chưa kiểm lại E2E · chạy được ngay. Phase lib + nối nhỏ trong form, không có trang mới (không cần cổng skill). Đầu ra cho phase 02, 09.

## Key Insights
- Catalog đã nói mỗi mục kiểm đọc tham số nào → không cần bảng tay. Một `check_item` có thể ứng với nhiều quy tắc (giá: một `PRICE-REF-*` mỗi cách tính giá) → lọc bằng `ruleAppliesTo(rule, hồ sơ)`.
- `params` dạng `profile:price` → hồ sơ của cấu hình sản phẩm; `shared:thresholds.old_sku_max` → nhóm chung + khoá.
- Form đã có tên mẫu trường (`price.packs[].size`…) trong `issue-field-map` → dùng làm mã ô (`data-field="<mẫu>"`), không đặt hệ mã thứ hai.
- Mục kiểm có `params: []` (vd. "số, dấu cách, Pack" trong tên) → không có đích → nút không hiện (phase 02 ghi câu "Quy tắc này cố định trong app").

## Requirements
1. `resolveRuleTargets({ checkItem, configuration })` → `RuleTarget[]` `{ kind: 'profile'|'shared', unit, field?, ruleId }`, không trùng, thứ tự theo catalog; cấu hình không có hồ sơ → một đích `kind: 'new-profile'` (dẫn tới `newProfileHref({configuration})`).
2. `ruleTargetHref(target)` trong `rules-edit-routes.ts`: `…/edit?field=<mẫu>`.
3. Form hồ sơ và form nhóm chung: đọc `?field=` lúc mở → cuộn tới, mở nhóm gập (nếu có) và focus ô; mẫu không có → mở đầu form, không lỗi.
4. Ánh xạ `params` → mẫu trường: `profile:price` → `price`, `profile:name` → `name`, `profile:description` → `description`, `shared:<u>.<k>` → `<k>`.

## Architecture / Data flow
```
ProductRow.item + configuration ─► resolveRuleTargets (lib, thuần)
  catalog (loadCatalog) ─ lọc check_items ∋ item ─ ruleAppliesTo(hồ sơ) ─► params ─► RuleTarget[]
RuleTarget ─► ruleTargetHref ─► /rules/product-types/<slug>/edit?field=price
editor: useSearchParams('field') ─► document.querySelector('[data-field="price"]') ─► scrollIntoView + focus
```

## Related Code Files
- Tạo: `lib/rules/locate/resolve-rule-targets.ts`, `lib/rules/locate/rule-param-field.ts`, `components/features/rules-edit/fields/use-focus-field-from-url.ts`, `tests/unit/rules-locate/resolve-rule-targets.test.ts`, `tests/unit/rules-edit-ui/focus-field-from-url.test.ts`
- Sửa: `rules-edit-routes.ts` (+`ruleTargetHref`), `fields/field-shell.tsx` (`data-field`), `profile/profile-editor.tsx` + `shared-units/shared-unit-editor.tsx` (1 dòng gọi hook mỗi file)
- Không đụng: catalog YAML, `lib/checks/**`

## Implementation Steps
1. RED: test bộ tìm đích trên catalog thật + `rules-seed.json`: `price` của "Bookmark Card" (fixed) → 1 đích `profile price`; `price` của "Wreaths" → `profile price` + `shared thresholds.old_sku_max` (nếu catalog nói vậy); `desc_spelling` → 2 đích `spelling.*`; mục `params: []` → rỗng; cấu hình lạ → `new-profile`.
2. Viết `rule-param-field.ts` + `resolve-rule-targets.ts` tới xanh.
3. RED jsdom: mở editor với `?field=price.packs` → ô có focus; mẫu lạ → không ném lỗi.
4. Hook + `data-field` + 2 dòng gọi.

## Todo List
- [x] Test RED bộ tìm đích (`tests/unit/rules-locate/resolve-rule-targets.test.ts`)
- [x] Lib tìm đích + ánh xạ tham số (`lib/rules/locate/resolve-rule-targets.ts`)
- [x] `ruleTargetHref` (`components/features/rules-edit/rules-edit-routes.ts`)
- [x] Hook focus theo URL + `data-field` (`fields/use-focus-field-from-url.ts`)

## Success Criteria
Test xanh; mọi `params` trong catalog thật ánh xạ được ra mẫu trường mà form có (test lặp catalog: không mẫu mồ côi).

## Test matrix
| Lớp | Gì |
|---|---|
| Unit | tìm đích 5 ca + quét toàn catalog ra mẫu có thật |
| jsdom | focus theo `?field=` |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Catalog `params` thiếu/sai cho một mục → nút dẫn sai chỗ | M | M | Test quét toàn catalog; mục không đích thì không hiện nút |
| Mẫu trường đổi tên ở phase sau | L | M | Test "không mẫu mồ côi" đỏ ngay |

## Rollback
`git revert`; chỉ thêm code, không dữ liệu.

## Security Considerations
`field` từ URL chỉ dùng làm giá trị so khớp `data-field` (escape bằng `CSS.escape`), không chèn HTML.

## Next Steps
02 (nút trên trang kết quả), 09 (lối vào theo việc).
