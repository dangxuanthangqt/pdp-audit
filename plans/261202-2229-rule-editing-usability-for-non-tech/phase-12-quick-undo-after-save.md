# Phase 12 — "Đã lưu · Hoàn tác" ngay sau khi lưu

## Context Links
- Khối xong: `components/features/rules-edit/profile/profile-done-block.tsx`, `shared-units/shared-done-block.tsx`
- Hoàn tác có sẵn: `components/features/rules-edit/history/{undo-flow,undo-change-set-link,undo-refusal}.tsx|ts`, `lib/rules/edit/undo-draft.ts`, route `/rules/history/[id]/undo`

## Overview
P3 · 3h · code xong trên nhánh `usability-phase-12` (03/12/2026), còn E2E + xem giao diện · chờ 05 (đã xong). Phase trang nhỏ.

## Key Insights
- Hoàn tác đúng đường cũ: tạo nháp hoàn tác → duyệt → xác nhận. Nút mới chỉ là **lối tắt** tới `/rules/history/<id>/undo` với lý do điền sẵn "Hoàn tác ngay sau khi lưu" — không tạo đường ghi thứ hai.
- Khối xong đã biết id bộ thay đổi vừa ghi.

## Requirements
1. Sau lưu thành công: dòng "Đã lưu · Hoàn tác" (toast có nút + khối xong có nút) → `undoHref(id, {reason})`.
2. Bộ thay đổi đã bị bộ sau chặn → nút ẩn, khối xong giữ link lịch sử như cũ.

## Related Code Files
- Sửa: `profile-done-block.tsx`, `shared-done-block.tsx`, `history/undo-flow.tsx` (đọc `reason` từ query làm giá trị đầu), `rules-edit-routes.ts` (`undoHref`), `messages/{vi,en}/rules-edit.json`
- Tạo: `tests/e2e/rules-quick-undo.spec.ts`

## Implementation Steps
1. RED E2E: sửa ngưỡng → lưu → bấm Hoàn tác → xác nhận → giá trị về cũ, lịch sử có bộ `undo`.
2. Dựng; cổng skill ngắn.

## Todo List
- [x] `undoHref(id, {reason})` + trang hoàn tác đọc `?reason=` (cắt tối đa `REASON_MAX`) → `UndoFlow.initialReason` → `ProfileReviewSteps.initialReason`; test `tests/unit/rules-edit-ui/{quick-undo-link,undo-flow}.test.ts`, `tests/unit/pages/rules-undo-page.test.ts`
- [x] Nút "Hoàn tác" ở 2 khối xong (hồ sơ + nhóm chung); khoá `rulesEdit.done.{undo,undoReason}` vi/en. **Không làm toast**: khối xong là banner trạng thái lịch sự rồi, thêm toast sẽ đọc hai lần.
- [ ] E2E `tests/e2e/rules-undo-quick.spec.ts` (đã viết, **chưa chạy**: không có bản golden). Đặt tên sau `rules-undo-history*` để thứ tự spec ghi không đổi (tên `rules-quick-undo` trong bản cũ sẽ xếp trước `rules-shared-edit`)
- [ ] Cổng `evon:ui-ux` ngắn (ảnh khối xong có thêm nút): chưa làm

## Success Criteria
E2E xanh; không route/API mới.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lý do từ query bị chèn chữ lạ | L | L | Chỉ làm giá trị đầu của ô, người dùng sửa được; độ dài giới hạn như ô lý do |

## Rollback
`git revert`.

## Security Considerations
Lý do đi qua kiểm ô lý do có sẵn.

## Next Steps
16.
