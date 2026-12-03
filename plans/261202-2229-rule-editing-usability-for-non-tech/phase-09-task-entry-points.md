# Phase 09 — Lối vào theo việc cần làm

> **HOÃN (03/12/2026).** Phụ thuộc đường mới của 08 (đã hoãn). Phase 02 đã có đường chính từ kết quả kiểm tới đúng quy tắc. Mở lại khi 08 được làm hoặc chủ dự án thấy thiếu lối vào.

## Context Links
- `app/(pages)/rules/page.tsx`, `components/features/rules-edit/rules-entry-actions.tsx`
- Phase 01 (`ruleTargetHref`, `?field=`), phase 08 (đường mới), `components/ui/combobox.tsx` (danh sách dài — quyết định Combobox)
- Giá trị Odoo mới: `components/features/rules-edit/odoo-values/**`, `lib/views/unknown-odoo-values-read-model.ts`

## Overview
P3 · 5h · pending · chờ 01, 08. Phase trang nhỏ.

## Key Insights
- Người dùng nghĩ theo việc ("đổi giá"), không theo mô hình dữ liệu. Mỗi lối vào chỉ là **một link sâu** tới form có sẵn + ô được focus — không form mới.
- "Đổi giá" cần chọn hồ sơ trước: 72 mục → Combobox tìm được.

## Requirements
Khối "Bạn muốn làm gì?" đầu `/rules`, 5 thẻ:
1. **Đổi giá** → chọn loại sản phẩm (Combobox) → `/rules/product-types/<slug>/edit?field=price`.
2. **Thêm mẫu tên** → chọn loại → `?field=name.patterns` (hoặc bộ mẫu chung ở trang Tên).
3. **Cho phép một từ** (chính tả) → trang Mô tả/Tên `?field=spelling.<danh sách>&add=1` (focus ô thêm).
4. **Thêm dịp lễ** → `/season/settings?field=seasons.occasions&add=1`.
5. **Xử lý loại sản phẩm mới từ Odoo** → danh sách giá trị Odoo mới (số lượng hiện trên thẻ; 0 → thẻ mờ "Không có loại mới").

## Related Code Files
- Tạo: `components/features/rules-edit/task-entry/{task-entry-cards,profile-picker-for-task}.tsx`, `tests/e2e/rules-task-entry.spec.ts`
- Sửa: `app/(pages)/rules/page.tsx` (gắn khối), `fields/use-focus-field-from-url.ts` (`add=1` focus nút Thêm), `messages/{vi,en}/rules.json` (khoá `taskEntry.*`), `guide-screen-rules.json`

## Implementation Steps
1. RED jsdom: `add=1` focus nút Thêm của danh sách đúng mẫu.
2. Cổng skill → thẻ + chọn hồ sơ.
3. E2E: 5 thẻ mở đúng chỗ, ô đúng có focus.

## Todo List
- [ ] `add=1`
- [ ] 5 thẻ + chọn hồ sơ
- [ ] E2E + axe + §9

## Success Criteria
E2E 5 kịch bản xanh; axe sạch.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Đường đích đổi sau này | L | M | Dùng `ruleTargetHref` duy nhất; E2E bắt |

## Rollback
`git revert`.

## Security Considerations
Không có.

## Next Steps
16.
