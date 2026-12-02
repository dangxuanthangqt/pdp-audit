# Phase 01 — Viết §9 vào page-phase-procedure (chuẩn câu gợi ý theo trang)

## Context Links
- [page-phase-procedure.md](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) (§1–§8, plan UI) · [plan.md](plan.md)
- Hạ tầng có sẵn: `components/shell/page-header.tsx` (`description?: string`), `components/ui/empty-state.tsx` (`description`, `action`, chú thích "an empty screen should say what to do").

## Overview
P2 · pending · 0.5h · không chờ gì. Chỉ sửa chữ trong file plan UI: thêm §9 để mỗi phase trang UI 05–10 viết câu mô tả trang + bước tiếp theo khi trang rỗng, cùng lúc dựng trang. Không sửa §1–§8.

## Key Insights
- Hiện mọi trang danh sách đã có `description` (vd "Mọi collection trên site, quét tới đâu thấy số tới đó.") nhưng phần lớn chỉ mô tả, chưa nói bước tiếp theo. Trang chi tiết (`/collections/[handle]`, `/products/[handle]`, `/season/[slug]`) dùng `description` cho số liệu (SKU, số PDP) → giữ, không chèn gợi ý.
- `EmptyState` đang dùng ở 5 chỗ, không chỗ nào có `action`. Test tìm theo tiêu đề rỗng (`pages-render-read-model.test.ts:130` "Collection này chưa được quét", `image-check-page.test.ts:67`) → **tiêu đề giữ nguyên từng ký tự**, chỉ thêm/sửa `description` + `action`.
- `EmptyState` cho phép `action` là `Button`/link; điều hướng sang trang khác dùng `Link` của Next bọc kiểu nút có sẵn (không component mới).

## Requirements
§9 nêu: phạm vi, giọng văn, độ dài, khoá i18n, kiểm chứng, commit. Không quy định nội dung cụ thể từng trang (phase trang tự viết theo chuẩn, chủ dự án thấy ở cổng skill).

## Related Code Files
Sửa: `../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` (thêm §9 cuối file). Không đụng code.

## Implementation Steps
1. Thêm cuối file, nguyên văn ý sau (gọn, tiếng Việt có dấu):
   ```
   ## 9. Gợi ý theo trang (thêm từ plan 261201-2156-in-app-user-guide)
   Làm cùng commit chữ §8 (hoặc commit dáng nếu i18n chưa sẵn). Chỉ file sở hữu của phase.
   1. PageHeader trang danh sách/trang chính: `description` 1–2 câu, ≤ 160 ký tự: trang để làm gì + bước tiếp
      ("Trang này để… Xong thì…"). Trang chi tiết giữ `description` số liệu, không thêm gợi ý.
   2. Mọi chỗ rỗng (không dữ liệu, chưa quét, chưa nạp, lọc ra 0 dòng) dùng `EmptyState`: giữ `title` từng ký tự
      (test tìm theo tên); `description` nói vì sao rỗng; `action` = một nút/link tới bước tiếp (vd chưa có dữ liệu Odoo
      → "Mở Nguồn dữ liệu" tới `/sources`; lọc ra 0 dòng → nút Xóa bộ lọc có sẵn, không thêm link). Bảng/widget nhỏ:
      `action` chỉ khi có bước tiếp rõ ràng.
   3. Giọng: người vận hành không rành kỹ thuật; câu chủ động, động từ đầu câu; không tên file, lệnh, mã lỗi, khái
      niệm code (job/worker được dùng vì giao diện đã gọi vậy); tên nút/trang viết đúng như trên giao diện.
   4. Chữ qua next-intl, namespace của trang (§8): khoá `pageHeader.description`, `empty.<tên>.{title,description,action}`;
      `en` cùng commit. Hành vi nói trong câu phải có thật trong code của trang (không hứa tính năng chưa có).
   5. Kiểm: test trang + spec E2E của route xanh không sửa kỳ vọng; `tests/unit/ui/page-header-description-guard.test.ts`
      (có từ plan hướng dẫn phase 04) xanh; link `action` mở đúng trang.
   6. Câu mới của trang báo cho plan hướng dẫn: nếu khác mô tả trong `/guide` (bản đồ màn), sửa `messages/*/guide.json`
      trong cùng commit (khoá `guide.screens.<route>`), không để hai nơi nói khác nhau.
   ```
2. Không sửa `plan.md` plan UI ở bước này (đã trỏ tới page-phase-procedure; ghi chú phụ thuộc đã thêm lúc lập plan).
3. File plan nằm ngoài git của app → không commit trong app.

## Todo List
- [ ] Thêm §9 vào page-phase-procedure.md
- [ ] Đọc lại: không mâu thuẫn §3 (giữ câu chữ nghiệp vụ) — §9 là ngoại lệ có chủ đích cho `description`/`EmptyState`, ghi rõ

## Success Criteria
§9 có trong file, §1–§8 không đổi (`diff` chỉ phần thêm); phase trang UI 05 trở đi đọc thấy chuẩn khi mở quy trình.

## Scope Contract
- **Changed**: một mục chữ trong file plan.
- **Impacted**: cách làm phase trang UI 05–10 (thêm việc nhỏ).
- **Will verify**: đọc lại; `diff` chỉ thêm.
- **Deliberately skipped**: mọi test — không chạm code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Mâu thuẫn §2 "không đổi câu chữ" của lệnh skill | M | L | §9 ghi rõ ngoại lệ chỉ cho `description` + `EmptyState.description/action`; tiêu đề giữ |
| UI 05 commit trước khi đọc §9 | M | L | Phase 03 retrofit thêm route đó |

## Security Considerations
Không.

## Next Steps
UI 05–10 áp §9. Phase 03 xử lý trang đã dựng trước.
