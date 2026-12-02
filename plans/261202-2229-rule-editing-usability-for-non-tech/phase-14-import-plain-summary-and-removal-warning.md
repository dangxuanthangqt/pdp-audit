# Phase 14 — Nhập tệp: tóm tắt dễ hiểu + cảnh báo xoá

## Context Links
- Màn nhập: `app/(pages)/rules/import/page.tsx`, `components/features/rules-edit/import/{import-flow,import-check-body,import-review-steps}.tsx`
- Khác biệt: `lib/rules/edit/{rule-change-diff,format-draft-summary}.ts`, `review/{diff-summary,diff-view-model}.tsx|ts`

## Overview
P3 · 5h · pending · chạy được ngay (không chờ phase khác của plan này). Lib RED trước + khối trên màn nhập.

## Key Insights
- Tệp `full` thiếu hồ sơ = xoá hồ sơ đó — dễ xảy ra khi AI/người dùng gửi lại tệp thiếu. Hiện chỉ thấy trong khác biệt chi tiết.
- Tóm tắt dễ hiểu suy từ khác biệt có sẵn (không tính lại): đếm theo loại đơn vị và loại thay đổi, gọi bằng tên dễ hiểu.

## Requirements
1. `summarizeChangePlain(diff)` → các dòng như "Thêm 2 dịp lễ", "Đổi giá 1 loại sản phẩm", "Xoá 0 loại sản phẩm", "Đổi 3 từ cho phép chính tả" (ICU số nhiều, vi/en).
2. Khối tóm tắt đặt **trên** khác biệt chi tiết ở màn nhập (và tái dùng ở khối duyệt chung nếu gọn).
3. Tệp `full` có xoá hồ sơ → khối cảnh báo đỏ nổi bật: "Tệp này sẽ XOÁ N loại sản phẩm: …" + gợi ý "Nếu chỉ muốn sửa vài mục, dùng tệp một phần"; bước xác nhận cần tick "Tôi hiểu sẽ xoá N loại".
4. Có cảnh báo theo nghĩa (phase 11, nếu đã có) → dòng "M cảnh báo cần xem".

## Related Code Files
- Tạo: `lib/rules/edit/summarize-change-plain.ts`, `components/features/rules-edit/import/{import-plain-summary,import-removal-warning}.tsx`, `tests/unit/rules-edit/summarize-change-plain.test.ts`, `tests/e2e/rules-import-removal-warning.spec.ts`
- Sửa: `import-check-body.tsx`, `import-review-steps.tsx` (tick xác nhận), `messages/{vi,en}/rules-edit.json`, `guide-screen-rules.json`

## Implementation Steps
1. RED: diff fixture → đúng các dòng; xoá trong `full` → `removals` liệt kê tên.
2. Khối + tick bắt buộc; cổng skill.
3. E2E: nhập `full` thiếu 1 hồ sơ → cảnh báo, nút xác nhận khoá tới khi tick.

## Todo List
- [ ] Lib tóm tắt + test
- [ ] Khối tóm tắt + cảnh báo xoá + tick
- [ ] E2E + axe + §9

## Success Criteria
E2E xanh; tóm tắt khớp số trong khác biệt chi tiết (test).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Đụng `import/**` cùng lúc phase 0025/09 (link từ màn nhập tới hướng dẫn) | M | L | Chỉ sửa 2 file nêu trên; rebase; kiểm `git log` |

## Rollback
`git revert`.

## Security Considerations
Không có.

## Next Steps
16.
