# Phase 03 — Sửa lại gợi ý trên trang đã dựng trước §9 (dashboard)

## Context Links
- §9: [page-phase-procedure.md](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) (phase 01)
- `app/(pages)/page.tsx` (UI 04, commit `5a66e75`), `components/features/dashboard/missing-references-panel.tsx:53`, `components/features/shared/load-problem.tsx`
- Plan i18n: trích chữ dashboard là việc của plan i18n (sau i18n 02) — xem ghi chú cuối plan.md kia.

## Overview
P2 · completed (02/12) · 1h · **chờ i18n 02 + commit trích chữ dashboard** (`git log --oneline -- messages/vi/dashboard.json` có commit). Áp §9 cho route đã commit trước khi §9 tồn tại: chắc chắn `/`; thêm route UI 05 (`/collections`, `/collections/[handle]`, `/products/[handle]`) **nếu** commit UI 05 có trước §9 và không làm §9.

## Key Insights
- `/` có `description` "Tổng quan kết quả kiểm tra PDP và việc nên làm trước." — chưa nói bước tiếp. Không test nào khẳng định câu này (grep `tests/`).
- Dashboard không có `EmptyState`; khối rỗng duy nhất là câu ở `missing-references-panel.tsx:53` ("Không có trường hợp nào…") — đó là trạng thái tốt, không cần `action`; giữ nguyên. Khi chưa quét collection nào, heatmap chỉ còn link tới collections (`collection-heatmap.tsx:55`) — đủ, không thêm.
- `LoadProblem` (dùng chung, thuộc UI 03 / i18n 02) không thêm `action` ở đây (ngoài phạm vi, và lỗi tải không có "bước tiếp" chắc chắn).
- Vậy retrofit dashboard ≈ đổi một câu mô tả (vi + en). Giữ việc nhỏ, đúng YAGNI.

## Requirements
- `/`: `description` theo §9, vd "Xem việc nên làm trước. Bắt đầu ngày bằng nạp file Odoo mới ở Nguồn dữ liệu, rồi mở collection cần quét." (chốt câu theo nháp phase 02 đã duyệt, ≤ 160 ký tự).
- Route UI 05 (nếu thuộc diện): làm đủ §9 cho file sở hữu UI 05 — chỉ `description` + `EmptyState.description/action`, giữ `title`.

## Related Code Files
Sửa: `messages/{vi,en}/dashboard.json` (khoá `pageHeader.description` hoặc khoá hiện có do commit trích chữ đặt). Nếu commit trích chữ chưa tách thành khoá → `app/(pages)/page.tsx` (hai chỗ `description`, dùng một hằng/khoá chung — DRY). Diện UI 05: `messages/{vi,en}/{collections,collection-detail,listing,product-detail}.json` + file trang tương ứng (chỉ dòng `EmptyState`/`description`).
Không đụng: `components/features/shared/**`, `components/ui/**`, `lib/**`.

## Implementation Steps
1. `git log --oneline -- "app/(pages)/collections" components/features/collection-detail` + ngày commit §9 → xác định diện UI 05.
2. Sửa câu `/` (vi theo nháp duyệt, en tương đương).
3. Diện UI 05 (nếu có): rà `EmptyState` trong `collections-table.tsx`, `listing-table.tsx`, `collections/[handle]/page.tsx` ("Collection này chưa được quét" — `description` hiện nói "Bấm Quét collection ở trên", đã là bước tiếp; giữ) → chỉ thêm `action` khi bước tiếp nằm ở trang khác.
4. Kiểm (Success) → commit `feat(ui): page hint on the dashboard` (+ route UI 05 nếu có, một commit/route).

## Todo List
- [ ] Xác định diện UI 05
- [ ] Câu mô tả `/` vi + en
- [ ] (tuỳ) §9 cho route UI 05
- [ ] Kiểm, commit

## Success Criteria
`npm run typecheck && npm run lint` mã 0; `npx vitest run --config vitest.required.ts tests/unit/i18n tests/unit/pages tests/unit/ui` mã 0; `E2E_PYTHON_DB=<snapshot> npx playwright test tests/e2e/dashboard.spec.ts tests/e2e/accessibility.spec.ts` mã 0 không sửa kỳ vọng; mở `/` thấy câu mới ở cả `vi` và cookie `NEXT_LOCALE=en`.

## Scope Contract
- **Changed**: chữ mô tả trang `/` (+ tuỳ chữ rỗng route UI 05) trong messages.
- **Impacted**: test khớp khoá vi/en; test render trang; E2E dashboard (tìm theo tên vùng, không theo mô tả).
- **Will verify**: như Success — lớp unit cho khoá/render, E2E dashboard + axe cho trang thật.
- **Deliberately skipped**: parity, `lib/**`, API — `git diff --name-only -- lib app/api worker` rỗng.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Chạy trước commit trích chữ dashboard → giẫm file của plan i18n | M | M | Cổng `git log` ở Overview; chưa có thì chờ |
| Câu dài tràn ở 375px | L | L | `max-w-[55ch]` có sẵn; xem ảnh 375 |

## Security Considerations
Không.

## Next Steps
Phase 04 (song song được: file tách rời, trừ khi cùng sửa `messages/*/dashboard.json` — phase 04 không sửa file đó).

## Kết quả (02/12)
- §9 chưa có khi UI 05–10 dựng → rà **mọi** trang, không chỉ dashboard. Phần lớn đã nói bước tiếp (`/sources`, `/reports`, `/collections/[handle]` chưa quét, bảng lọc ra 0 dòng). Chỉ đổi 3 chỗ, mỗi chỗ một commit:
  - `/` mô tả: "Xem việc nên làm trước. Đầu ngày, nạp file Odoo mới ở Nguồn dữ liệu · Jobs, rồi mở collection cần quét." (`ad0f28e`)
  - `/collections` mô tả: thêm "Mở một collection để quét và xem lỗi từng sản phẩm." (`39762d0`)
  - `/image-check` rỗng: thêm link "Mở Nguồn dữ liệu · Jobs" → `/sources` + 1 dòng test (`ff80bf5`)
- Giữ nguyên có lý do: `/rules` rỗng (báo lập trình viên — không có trang để trỏ), `/reports` "quy tắc sai" rỗng (bước tiếp nằm ở từng sản phẩm, không một link), widget nhỏ (mismatches nhóm rỗng, lịch sử quy tắc, giá trị Odoo mới) là trạng thái tốt.
- Câu chưa qua nháp phase 02 (chưa có) → phase 02 đối chiếu lại, đổi được.
- Kiểm: typecheck/lint 0; unit 2831 + required 458 xanh; E2E dashboard/axe/image-check/collection-review 11/11; câu mới thấy ở vi + `NEXT_LOCALE=en`.
- Thấy thêm (ngoài phạm vi): EN 375 `/` tràn 7px do chip tuổi dữ liệu "Odoo (Product_product.template_2026-11-11.xlsx): 19 days ago" không xuống dòng — tên file dài; câu mô tả không liên quan.
