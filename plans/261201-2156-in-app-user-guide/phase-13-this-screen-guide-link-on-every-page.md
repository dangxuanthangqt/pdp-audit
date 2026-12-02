# Phase 13 — Link "Hướng dẫn màn này" trên mỗi màn thật (chờ người dùng chọn)

## Context Links
- Câu hỏi mở 1 ([plan.md](plan.md#câu-hỏi-mở-trang-con-0212)) · [phase-11](phase-11-screen-guide-route-renderer-tests-and-group-a.md) (sổ đăng ký `routes[]`)
- App: `components/shell/{page-header,breadcrumbs}.tsx`, `lib/ui/nav-items.ts`, `docs/design-system.md` (hợp đồng PageHeader)

## Overview
P3 · pending (**chỉ làm nếu người dùng chọn phương án A hoặc B ở câu hỏi 1**) · 1.5h · chờ 12 (đủ 12 trang con). Đề xuất: link chữ nhỏ "Hướng dẫn màn này" cạnh breadcrumb, **tự sinh** từ đường dẫn — không sửa từng trang.

## Key Insights
- `PathBreadcrumbs` đã là client component đọc `usePathname()` → thêm link ở cùng chỗ: một hàm thuần `guideSlugForPath(pathname)` (khớp mẫu route trong sổ đăng ký, vd `/collections/[handle]` → `collection-detail`) trả slug hoặc `null`; `null` hoặc đang ở `/guide/**` → không hiện.
- Một chỗ sửa ở component dùng chung → mọi màn có link, màn mới tự có khi thêm route vào sổ đăng ký (test coverage phase 11 đã ép).
- Trang chi tiết truyền `crumbs` riêng (`Breadcrumbs`) → link phải gắn ở `PageHeader` (bọc cả hai nhánh), không trong `PathBreadcrumbs`.
- Sửa `components/shell/**` = commit `fix(ui-shared)`-kiểu riêng, chỉ khi không phase trang nào đang mở (page-phase-procedure §3).

## Requirements
- Link văn bản (không icon đơn độc), nhãn `shell.thisScreenGuide` ("Hướng dẫn màn này" / "Guide for this screen"), tới `/guide/<slug>`; vị trí: cuối hàng breadcrumb, phải; dưới 640px xuống dòng dưới tiêu đề. Không chiếm chỗ nút chính của PageHeader.
- Không hiện ở `/guide`, `/guide/**`, route không có slug.

## Related Code Files
- Tạo: `lib/ui/guide-slug-for-path.ts` (hàm thuần, đọc mẫu route từ sổ đăng ký — hoặc đặt cạnh sổ đăng ký nếu `lib/ui` không được import `components`), `tests/unit/ui/guide-slug-for-path.test.ts`.
- Sửa: `components/shell/page-header.tsx` (+ một client component con nhỏ nếu cần `usePathname`), `messages/{vi,en}/shell.json` (+1 khoá), `tests/e2e/guide-screens.spec.ts` (+1 test: từ mỗi màn thật không tham số, link mở đúng trang con), `docs/design-system.md` (1 dòng hợp đồng PageHeader).

## Implementation Steps
1. Hàm `guideSlugForPath` + unit test bảng (mọi route trong sổ đăng ký, `/guide`, `/guide/x`, route lạ, có query/hash).
2. Gắn link vào `PageHeader`; khoá `shell`.
3. Cổng skill nhẹ: `/evon:ui-ux` soát vị trí link trên `/collections` và một trang chi tiết; probe 375/1280.
4. Chạy `tests/unit/ui` + E2E dashboard, collection-review, guide, guide-screens, accessibility (PageHeader ở mọi trang — fail open: thêm spec nào dùng `getByRole('link')` đếm trong header).
5. Commit `feat(guide): link each screen to its guide page`, tác giả theo git config cục bộ, không nhắc AI.

## Todo List
- [ ] Người dùng chọn phương án (câu hỏi 1)
- [ ] Hàm + test; PageHeader; khoá shell
- [ ] Cổng skill nhẹ; E2E rộng; commit

## Success Criteria
Mọi màn thật có link tới đúng trang con (E2E); không màn nào có hai link; `npm test` + E2E toàn bộ mã 0 (component dùng chung → chạy rộng); axe sạch.

## Scope Contract
- **Changed**: PageHeader (dùng chung), 1 khoá `shell`, 1 hàm mới.
- **Impacted**: mọi trang (header), mọi E2E đếm link/role trong header.
- **Will verify**: `npm test` đủ + toàn bộ `npx playwright test` (shared component — fail open).
- **Deliberately skipped**: parity, worker — không chạm `lib/{checks,rules,…}`, `app/api`, `worker`.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| E2E hiện có tìm link theo tên/thứ tự trong header bị lệch | M | M | Chạy toàn bộ E2E; link nằm ngoài `nav` breadcrumb |
| Rối mắt cạnh breadcrumb ở màn hẹp | M | L | Cổng skill + probe 375; phương án B (chỉ trong mô tả) nếu người dùng thấy rối |
| Giẫm phase trang đang mở | L | M | Chỉ chạy khi không phase trang nào mở (§3) |

## Rollback
`git revert` một commit → mất link, trang con vẫn còn.

## Security Considerations
Slug suy từ pathname qua bảng cố định, không ghép URL từ input.

## Next Steps
Plan xong (cùng phase 05).
