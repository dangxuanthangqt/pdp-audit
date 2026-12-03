# Phase 14 — Nhập tệp: tóm tắt dễ hiểu (thu gọn)

## Context Links
- Màn nhập: `app/(pages)/rules/import/page.tsx`, `components/features/rules-edit/import/{import-flow,import-check-body,import-review-steps}.tsx`
- Khác biệt: `lib/rules/edit/{rule-change-diff,format-draft-summary}.ts`, `review/{diff-summary,diff-view-model}.tsx|ts`
- Cảnh báo xoá **đã có**: `import-review-steps.tsx:40` (`removing` khi `scope: full`), `review/confirm-change-dialog.tsx:99-117` (khối "Tệp là bộ đầy đủ: N hồ sơ sẽ bị xóa" + tên, nút xác nhận đỏ "…xóa N"), khoá `rulesEdit.diff.fullRemoves.*`

## Overview
P3 · 2h · code xong (nhánh `usability-phase-14`), còn cổng `evon:ui-ux` · chạy được ngay. Lib RED trước + một khối trên màn nhập.

**Thu gọn 03/12/2026:** cảnh báo xoá khi tệp `full` thiếu hồ sơ đã có sẵn (plan 0025): khối đỏ liệt kê tên + nút xác nhận đỏ có số hồ sơ. Bỏ yêu cầu khối cảnh báo thứ hai và ô tick "Tôi hiểu sẽ xoá N loại". Chỉ còn dòng tóm tắt dễ hiểu.

## Key Insights
- Tóm tắt dễ hiểu suy từ khác biệt có sẵn (không tính lại): đếm theo loại đơn vị và loại thay đổi, gọi bằng tên dễ hiểu.
- Kiểm `format-draft-summary.ts` (`summaryLines`) trước: nếu đã gần đủ, chỉ đổi chữ.

## Requirements
1. `summarizeChangePlain(diff)` → các dòng như "Thêm 2 dịp lễ", "Đổi giá 1 loại sản phẩm", "Đổi 3 từ cho phép chính tả" (ICU số nhiều, vi/en); dòng có số 0 không hiện.
2. Khối tóm tắt đặt **trên** khác biệt chi tiết ở màn nhập.
3. Có cảnh báo theo nghĩa (phase 11, nếu đã có) → dòng "M cảnh báo cần xem".

## Related Code Files
- Tạo: `lib/rules/edit/summarize-change-plain.ts` (hoặc mở rộng `format-draft-summary.ts`), `components/features/rules-edit/import/import-plain-summary.tsx`, `tests/unit/rules-edit/summarize-change-plain.test.ts`
- Sửa: `import-check-body.tsx`, `messages/{vi,en}/rules-edit.json`, `guide-screen-rules.json` (§9)

## Implementation Steps
1. RED: diff fixture → đúng các dòng; tổng khớp số trong khác biệt chi tiết.
2. Khối tóm tắt; cổng skill ngắn.

## Todo List
- [x] Lib tóm tắt + test (`review/plain-summary-view-model.ts`; đặt cạnh `diff-view-model.ts` vì dùng chung kiểu `UnitDiff`)
- [x] Khối tóm tắt (`import/import-plain-summary.tsx`, đặt trên `DiffSummary`) + §9 (`imDiff`)
- [ ] Dòng "M cảnh báo cần xem": chờ phase 11 (chưa có cảnh báo theo nghĩa)
- [ ] Cổng `evon:ui-ux` + E2E nhập tệp (chưa chạy, thiếu golden DB)

## Success Criteria
Tóm tắt khớp số trong khác biệt chi tiết (test); E2E nhập tệp cũ vẫn xanh.

## Risk Assessment
Thấp.

## Rollback
`git revert`.

## Security Considerations
Không có.

## Next Steps
16.
