# Phase 15 — Hướng dẫn "Cách nhờ AI sửa quy tắc"

> **HOÃN (03/12/2026)** theo phase 13. Chặn cũ "0025 phase 09" đã gỡ: `/guide/rule-file` đã vào `main`.

## Context Links
- **Chờ:** plan `261202-0025-rule-import-and-editing` phase 09 (trang `/guide/rule-file`, đang làm ở worktree `pdp-audit-web-rule-edit-09`) — **không sửa nội dung phase 09 của plan đó**; chỉ thêm mục sau khi nó merge.
- Phase 13 (`build-ai-edit-bundle`, lời dặn), phase 06 (`settingHelpText`)
- `app/(pages)/guide/rule-file/**`, `components/features/guide-rule-file/**`, `messages/{vi,en}/guide-rule-file.json`

## Overview
P3 · 4h · pending · chờ 13 + **0025 phase 09 merged**. Phase trang nhỏ (thêm một mục).

## Key Insights
- Hướng dẫn không chép lời dặn: hiện **đúng chữ** của lời dặn trong gói AI (đọc cùng khoá messages của phase 13).
- Phần nghĩa trường trong `/guide/rule-file` nên dùng `settingHelpText` — nếu phase 09 đã viết bảng nghĩa riêng, ghi thành nợ cho phase 17 (không sửa phase 09).

## Requirements
1. Mục mới "Cách nhờ AI sửa quy tắc" trong `/guide/rule-file` (anchor `#nho-ai`): 4 bước (chọn mục → Sao chép cho AI → dán vào AI, nói việc cần sửa → nhập tệp AI trả về ở trang Nhập, xem tóm tắt + cảnh báo xoá trước khi xác nhận).
2. 3–5 ví dụ việc thường gặp, mỗi ví dụ một câu nhờ mẫu: đổi giá một loại; thêm một dịp lễ với từ khoá; cho phép một từ chính tả; thêm mẫu tên; sửa tên cột Odoo.
3. Ghi chú chia sẻ dữ liệu: "Quy tắc có giá bán. Gửi cho dịch vụ AI bên ngoài cần chủ dự án đồng ý trước."
4. Không nhắc tên dịch vụ AI cụ thể; không chữ cấm; câu giọng người vận hành.
5. Link "Xem hướng dẫn đầy đủ" của popover ⓘ (06) trỏ về `/guide/rule-file#<mã>` khi bảng nghĩa có anchor.

## Related Code Files
- Tạo: `components/features/guide-rule-file/guide-ask-ai-section.tsx`, `tests/unit/guide/guide-ask-ai-section.test.ts`
- Sửa: trang `/guide/rule-file` (1 dòng gắn mục), `messages/{vi,en}/guide-rule-file.json` (thêm khoá `askAi.*`), mục lục của trang

## Implementation Steps
1. Kiểm `git log` thấy phase 09 merge; đọc cấu trúc trang thật.
2. RED unit: mục hiện lời dặn từ cùng khoá phase 13; có ghi chú chia sẻ dữ liệu.
3. Viết nội dung vi (chủ dự án duyệt) + en; dựng; axe.

## Todo List
- [ ] Chờ 0025/09 merge
- [ ] Mục + ví dụ + ghi chú dữ liệu
- [ ] Test + axe

## Success Criteria
Mục hiện trên `/guide/rule-file`; test xanh; guard chữ cấm xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Phase 09 đổi cấu trúc trang khi merge | M | L | Bắt đầu sau merge, đọc code thật |

## Rollback
`git revert`.

## Security Considerations
Nhắc rõ chia sẻ dữ liệu cần đồng ý.

## Next Steps
16.
