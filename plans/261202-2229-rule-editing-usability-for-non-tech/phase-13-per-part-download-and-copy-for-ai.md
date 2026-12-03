# Phase 13 — Tải từng phần + "Sao chép cho AI"

> **HOÃN (03/12/2026).** Chờ chủ dự án quyết có cần quy trình "nhờ AI sửa quy tắc" không, và có được gửi giá cho dịch vụ AI bên ngoài không (câu hỏi mở 6). Khi mở lại: nghĩa trường đọc từ nguồn chung của phase 06 (`guide-rule-file.json`), không còn `settingHelpText`/`setting-help-keys`.

## Context Links
- Xuất: `app/api/rules/export/route.ts` (hiện chỉ `scope: full`), `lib/rules/rule-file/**`; nhập một phần: `lib/rules/edit/merge-rule-file.ts` (`scope: partial`)
- Nghĩa trường phase 06: `lib/rules/meaning/{setting-help-keys,setting-help-text}.ts`, `messages/*/rule-setting-help.json`
- Danh sách: `app/(pages)/rules/page.tsx` (danh sách hồ sơ), trang sửa hồ sơ, trang cài đặt (08)

## Overview
P3 · 8h · pending · chờ 06, 08. Lib + API + nút. **Câu hỏi mở 6.**

## Key Insights
- Tệp một phần dùng **đúng định dạng** `pdp-audit-rules` với `scope: partial` → nhập lại không xoá gì.
- Gói AI = tệp một phần + nghĩa trường (từ `settingHelpText`, không chép câu) + lời dặn soạn sẵn → người dùng dán vào AI bên ngoài, nhận tệp về, nhập ở `/rules/import`. Không gọi API AI trong app.
- Lời dặn (khoá messages, vi/en): chỉ sửa đúng điều được nhờ; giữ nguyên định dạng và mọi trường khác; chỉ trả về các đơn vị đã đổi; giữ `scope: "partial"`; trả JSON hợp lệ, không giải thích thêm.

## Requirements
1. `GET /api/rules/export?units=product-types/a,shared/seasons` → tệp `scope: partial` chỉ các đơn vị đó (tên lạ → 400; không `units` → như cũ, `full`). Tên tệp: `quy-tac-<số đơn vị>-phan-<ngày>.json`.
2. Nút "Tải phần này" trên trang sửa mỗi hồ sơ/nhóm; chọn nhiều trên danh sách hồ sơ (ô tick) → "Tải các mục đã chọn".
3. Nút "Sao chép cho AI" (cạnh nút tải, cùng phạm vi chọn): chép vào bộ nhớ tạm khối chữ: lời dặn + nghĩa các trường liên quan (theo ngôn ngữ đang dùng) + JSON một phần; toast "Đã chép"; kèm câu nhắc "Gửi giá cho AI bên ngoài cần chủ dự án đồng ý".
4. Không có khả năng chép (trình duyệt chặn) → hộp thoại chứa chữ để tự chép.

## Architecture / Data flow
```
chọn đơn vị ─► GET /api/rules/export?units=… ─► buildPartialRuleFile(units) ─► tệp
            └► buildAiEditBundle({file, t}) = prompt + settingHelpText(mã thuộc đơn vị) + JSON ─► clipboard
AI ngoài ─► tệp sửa ─► /rules/import (đường có sẵn: kiểm, khác biệt, tác động, xác nhận)
```

## Related Code Files
- Tạo: `lib/rules/rule-file/build-partial-rule-file.ts`, `lib/rules/meaning/build-ai-edit-bundle.ts`, `components/features/rules-edit/download/{download-part-button,copy-for-ai-button,copy-fallback-dialog}.tsx`, `messages/{vi,en}/rules-download.json` (gồm lời dặn AI), `tests/unit/rules-download/{build-partial-rule-file,build-ai-edit-bundle}.test.ts`, `tests/e2e/rules-download-part.spec.ts`
- Sửa: `app/api/rules/export/route.ts` (tham số `units`), trang sửa hồ sơ/nhóm (gắn nút), danh sách hồ sơ (ô tick), `messages/*/index.ts`

## Implementation Steps
1. RED: tệp một phần nhập lại vào seed = 0 thay đổi; `units` lạ → 400; gói AI chứa đủ 4 phần nghĩa của mỗi mã thuộc đơn vị và đúng JSON.
2. Route + lib; nút; cổng skill.
3. E2E: tải 2 hồ sơ → nhập lại → "Không có thay đổi".

## Todo List
- [ ] Câu hỏi mở 6
- [ ] Xuất một phần + test vòng
- [ ] Gói AI từ nguồn nghĩa
- [ ] Nút + chọn nhiều + chép dự phòng
- [ ] E2E + axe

## Success Criteria
Vòng tải một phần → nhập = 0 thay đổi; grep: gói AI không chứa câu nghĩa chép tay (chỉ qua `settingHelpText`).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| AI trả tệp `full` hoặc bỏ đơn vị → xoá | M | H | Lời dặn giữ `partial`; phase 14 cảnh báo xoá nổi bật |
| Lộ giá cho dịch vụ ngoài | M | M | Câu nhắc + câu hỏi mở 6; hướng dẫn phase 15 |

## Rollback
`git revert`; xuất `full` giữ nguyên.

## Security Considerations
`units` so với danh sách đơn vị có thật (không ghép đường dẫn tệp). Không gửi gì ra ngoài từ app.

## Next Steps
14, 15.
