# Phase 10 — Bảng ký hiệu mẫu tên (thu gọn)

## Context Links
- Kiểm tên: `lib/checks/naming/**`, `lib/rules/standard/validate-name-patterns.ts`, `lib/rules/schemas-naming.ts`
- Form: `components/features/rules-edit/profile/profile-name-section.tsx`, `shared-units/pattern-sets-fields.tsx`
- Popover ⓘ phase 06; nhãn ký hiệu: phase-07-ui-gate-proposal dòng 18
- Xem trước trên sản phẩm thật phase 03 (`app/api/rules/preview/route.ts`) đã cho thấy mẫu tên mới đổi kết quả sản phẩm nào

## Overview
P3 · 2h · **code xong trên nhánh `usability-phase-10` (03/12/2026)**; còn chủ dự án duyệt chữ, E2E, xem giao diện. Chỉ thêm nội dung vào popover ⓘ của trường mẫu tên.

**Thu gọn 03/12/2026:** bỏ API `POST /api/rules/preview/name-pattern` và danh sách khớp ✓/✗ trực tiếp khi gõ. Lý do: xem trước của phase 03 đã chạy bộ kiểm thật trên sản phẩm thật khi sửa hồ sơ; một đường khớp thứ hai thêm route + rủi ro lệch kết quả mà lợi ích thêm nhỏ. Làm lại nếu chủ dự án thấy vẫn khó viết mẫu sau khi có bảng ký hiệu.

## Key Insights
- Cú pháp `{name}`, `{n}`, `[tuỳ chọn]` là DSL nhỏ có sẵn — không đổi; chỉ giải thích.
- Ví dụ khớp/không khớp trong bảng phải đúng với bộ kiểm tên thật → test gọi đúng hàm biên dịch mẫu của bộ kiểm cho từng ví dụ.

## Requirements
1. Phần "Ví dụ" trong popover ⓘ của `name.patterns` và bộ mẫu chung: bảng 3 ký hiệu, mỗi ký hiệu một ví dụ khớp và một ví dụ không khớp (vi + en, nguồn messages của phase 06).
2. Mẫu sai cú pháp → câu lỗi dễ hiểu dưới ô (từ `validate-name-patterns`; kiểm xem đã có chưa, có rồi thì bỏ mục này).

## Related Code Files
- Sửa: `messages/{vi,en}/guide-rule-file.json` (nguồn nghĩa phase 06), nội dung popover của trường mẫu tên
- Tạo: `tests/unit/rules-meaning/name-pattern-examples.test.ts` (mỗi ví dụ trong bảng cho đúng kết quả của bộ kiểm tên thật)
- Không đụng: `lib/checks/naming/**` (chỉ gọi; cần export → commit `fix` 1 dòng riêng)

## Implementation Steps
1. RED: `{name} Advent Calendar` khớp "Holiday Advent Calendar", không khớp "Advent Calendar Holiday" — qua đúng hàm của bộ kiểm.
2. Viết bảng vào messages; gắn vào popover.

## Todo List
- [x] Test ví dụ so bộ kiểm thật (`tests/unit/rules-meaning/name-pattern-examples.test.ts`, dùng `pyStrip` + `compilePattern` + `pyMatch` như đường N1 của `lib/checks/naming/index.ts`)
- [x] Bảng ký hiệu vi + en trong popover (`fieldHelp.patterns.symbols` + `fields/name-pattern-symbols.tsx`, gắn trong `setting-help.tsx`; dùng chung cho mẫu tên của hồ sơ và của bộ mẫu chung vì cùng khoá `patterns`)
- [x] Mục 2 (câu lỗi cú pháp): đã có sẵn (`NAME_PATTERN_INVALID` trong `validate-name-patterns.ts`) → bỏ
- [ ] Chủ dự án duyệt chữ; xem giao diện popover bằng mắt; E2E

## Success Criteria
Mọi ví dụ trong bảng khớp đúng như bộ kiểm tên; không route mới.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Ví dụ sai so với bộ kiểm (chuẩn hoá tiêu đề) | L | M | Test gọi đúng hàm của bộ kiểm |

## Rollback
`git revert`.

## Security Considerations
Không có (nội dung tĩnh).

## Next Steps
16.
