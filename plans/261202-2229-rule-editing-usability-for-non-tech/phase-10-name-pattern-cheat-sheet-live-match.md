# Phase 10 — Bảng ký hiệu mẫu tên + khớp tên thật

## Context Links
- Kiểm tên: `lib/checks/naming/**`, `lib/rules/standard/validate-name-patterns.ts`, `lib/rules/schemas-naming.ts`
- Form: `components/features/rules-edit/profile/profile-name-section.tsx`, `shared-units/pattern-sets-fields.tsx`
- Route xem trước phase 03 `app/api/rules/preview/route.ts`; nhãn ký hiệu: phase-07-ui-gate-proposal dòng 18

## Overview
P3 · 6h · pending · chờ 03, 07. Phase trang nhỏ.

## Key Insights
- Cú pháp `{name}`, `{n}`, `[tuỳ chọn]` là DSL nhỏ có sẵn — không đổi; chỉ giải thích và cho thử.
- Khớp phải dùng **đúng hàm biên dịch mẫu** của bộ kiểm tên (không viết regex thứ hai).
- Tên thật: tiêu đề sản phẩm cùng cấu hình (mẫu riêng) hoặc các cấu hình dùng bộ mẫu (bộ chung) từ lần kiểm gần nhất.

## Requirements
1. Bảng ký hiệu cạnh ô mẫu tên (gập trên màn nhỏ): 3 ký hiệu, mỗi ký hiệu một ví dụ khớp/không khớp.
2. Gõ mẫu → (chờ 400 ms) danh sách tối đa 10 tên thật, mỗi tên dấu ✓ khớp / ✗ không khớp; tổng "khớp 8/10".
3. Mẫu sai cú pháp → câu lỗi dễ hiểu dưới ô (từ `validate-name-patterns`), không gọi server.
4. Mở rộng route 03: `POST /api/rules/preview/name-pattern` `{ configuration | patternSet, patterns }` → `{ titles: [{title, matches}] }`.

## Related Code Files
- Tạo: `lib/rules/preview/match-name-pattern-sample.ts`, `app/api/rules/preview/name-pattern/route.ts`, `components/features/rules-edit/preview/{name-pattern-cheat-sheet,name-pattern-live-match}.tsx`, `tests/unit/rules-preview/match-name-pattern-sample.test.ts`, `tests/e2e/rules-name-pattern-help.spec.ts`
- Sửa: `profile-name-section.tsx`, `pattern-sets-fields.tsx` (gắn), `messages/{vi,en}/rules-preview.json`
- Không đụng: `lib/checks/naming/**` (chỉ gọi; cần export → commit `fix` 1 dòng riêng)

## Implementation Steps
1. RED: `{name} Advent Calendar` khớp "Holiday Advent Calendar", không khớp "Advent Calendar Holiday"; kết quả bằng kết quả bộ kiểm tên thật cho cùng tiêu đề.
2. Route + hook; cổng skill; E2E gõ mẫu → ✓/✗.

## Todo List
- [ ] Lib khớp + test so bộ kiểm thật
- [ ] Route
- [ ] Bảng ký hiệu + danh sách khớp
- [ ] E2E + axe

## Success Criteria
Khớp trùng bộ kiểm tên 100 % trên fixture; E2E xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Khớp khác kết quả thật (chuẩn hoá tiêu đề) | M | H | Gọi đúng hàm của bộ kiểm, test so sánh |

## Rollback
`git revert`.

## Security Considerations
Mẫu do người dùng gõ biên dịch qua hàm có sẵn (đã thoát ký tự regex); giới hạn độ dài mẫu.

## Next Steps
16.
