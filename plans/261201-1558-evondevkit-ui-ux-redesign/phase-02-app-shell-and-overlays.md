# Phase 02 — Khung app + lớp nổi

## Context Links
- Skill: `references/layouts/app.md`, `references/layouts/app/shell.md` (Sidebar, nhóm nút header), `references/layouts/overlay.md` (drawer, chuyển động), `references/review.md` (bảng "Dáng lấy từ skill")
- App: `app/layout.tsx`, `components/shell/{app-shell,nav-sidebar,page-header,breadcrumbs,banner,rule-errors-panel}.tsx`, `components/ui/{drawer,toast}.tsx`, `lib/ui/nav-items.ts`, `app/{error,global-error}.tsx`
- Hợp đồng: `docs/design-system.md` mục Shell, Toast, Banner, Breadcrumbs, Server/client boundary
- Test: `tests/unit/ui/{app-shell,app-error,nav-and-time,overlays-and-feedback}.test.ts`, `tests/unit/pages/rate-limit-banner-and-backup.test.ts`

## Overview
P2 · pending · 7h. Dựng lại khung theo bộ mặt đã duyệt ở phase 01: sidebar (9 mục, logo chữ), header trang, breadcrumb, banner, toggle theme, drawer, toast, trang lỗi. **Lệch D7 của skill có lý do**: D7 khuyên sửa khung sau cùng; ở đây token mới (01) đã đổi màu khung, và phase 07 plan quy tắc phải dựng trên khung mới → khung đi sớm. Bù rủi ro bằng test shell + E2E đủ.

## Key Insights
- Hợp đồng phải giữ: skip link đầu tiên → `<main id="main-content">` focus được; một `<h1>`/trang; sidebar từ `lg`, menu thu dưới `lg` (`aria-expanded`, `aria-controls`); mục đang chọn `aria-current` + không chỉ bằng màu; slot `banners` (`empty:hidden`); `PageHeader` vẽ breadcrumb; toast `z-[60]`, `aria-live`, không lấy focus, lỗi không tự tắt, tối đa 5; `keepModalOpenForToasts` trên mọi `DialogPrimitive.Content`.
- `rateLimitBanner()` là hàm đọc log theo request (`connection()`), không đổi.
- Không có theme toggle, không dark mode: app chỉ có chế độ sáng (người dùng chốt 01/12). Skill gợi ý nút Sáng/Tối/Hệ thống (M31) thì bỏ dòng đó ở cổng.
- Nhãn mục nav và href không đổi (E2E + test dùng); được đổi icon, nhóm, thứ tự hiển thị chỉ khi người dùng chọn dòng Cấu trúc.

## Requirements
- Đầu sidebar: dấu tim Lovepop `public/brand/lovepop-mark.png` (đỏ gốc, không tô lại, `next/image` cỡ ~28px, `alt=""` vì chữ "PDP Audit" đứng cạnh) + chữ "PDP Audit" màu `#14532d`.
- Shell theo **Mint sương** trong `DESIGN.md` và mẫu `visuals/mint-dashboard-suggestion.html`: nền trang mint có vệt sáng, sidebar là card trắng nổi bo 24px (mục đang chọn nền `#d4f1e3` chữ `#14532d`), thanh "Mở collection" dạng ô tìm kiếm bo tròn ở đầu trang (dời `open-collection-form` từ dashboard lên khung, giữ submit/lỗi/handler — phối hợp với phase 04); 375 không cuộn ngang; menu thu mở/đóng có chuyển động (`overlay.md`) và tôn trọng `prefers-reduced-motion`.
- Drawer/toast theo `overlay.md`; giữ API (props, `useToast()`).
- Đạt tương phản ở chế độ sáng; logo đọc được.

## Architecture
`RootLayout` (server, font + init script) → `ToastProvider` → `AppShell` (skip link, `NavSidebar` client, slot banner, `<main>`). Trang tự vẽ `PageHeader` (+ breadcrumb). Không đổi ranh giới server/client: chỉ giá trị thuần qua ranh giới.

## Related Code Files
- Sửa: `app/layout.tsx`, `components/shell/*`, `components/ui/{drawer,toast}.tsx`, `lib/ui/nav-items.ts` (chỉ icon/nhóm), `app/{error,global-error}.tsx`; test shell chỉ khi selector dáng (class) bị assert — không sửa assert hành vi.
- Không đụng: `components/features/sources/rate-limit-banner.tsx` (thân hàm), `components/ui/*` khác (01).

## Implementation Steps
1. Lệnh: `/evon:ui-ux dựng lại theo gu skill, bỏ style cũ: khung app (sidebar, header trang, breadcrumb, banner, drawer, toast; chỉ chế độ sáng, không nút đổi theme) tại http://127.0.0.1:3000/ và http://127.0.0.1:3000/collections/holiday-card-packs. Theo DESIGN.md và /design-system đã duyệt. Chỉ sửa: app/layout.tsx, components/shell/*, components/ui/{drawer,toast}.tsx, lib/ui/nav-items.ts (icon), app/error.tsx, app/global-error.tsx. Giữ nhãn/href menu, skip link, aria-current, slot banner, hợp đồng Toast trong docs/design-system.md. Không viết chữ mới.`
2. Cổng `ok`/`bỏ N` → dựng → probe `--sweep` (mở menu ở 375, mở drawer từ "Chi tiết" một dòng bảng) ≤3 vòng.
3. Kiểm: `npm run typecheck && npm run lint && npm test`; `T=bui; npm run ${T}ld`; `E2E_PYTHON_DB=<snapshot> npx playwright test` (đủ 9 spec: khung có mặt ở mọi luồng).
4. Ghi `DESIGN.md` (dòng khung nếu skill chốt thêm); commit `feat(ui): rebuild the app shell, drawer and toast in the evon style`.

## Todo List
- [ ] Cổng + dựng shell
- [ ] Drawer, toast, trang lỗi
- [ ] Probe light, menu 375, drawer mở
- [ ] `npm test` + build + E2E đủ

## Success Criteria
`npm test`, typecheck, lint, build, 9 spec E2E exit 0; probe 0 mã `P` ở `/` và `/collections/holiday-card-packs` light, gồm ảnh menu mở 375 và drawer mở; Tab: skip link là điểm dừng đầu, Enter → `main`; toast lỗi vẫn còn sau khi đóng drawer.

## Scope Contract
- **Changed**: khung, drawer, toast, trang lỗi.
- **Impacted**: mọi route (khung bọc tất cả), mọi spec E2E, test shell/overlay/toast.
- **Will verify**: `npm test` đủ; E2E đủ (khung tham gia mọi luồng); probe 2 route đại diện + ảnh 12 route ở 1280 light để thấy khung không vỡ ở trang nào.
- **Deliberately skipped**: nội dung từng trang (phase 04–10).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Đổi khung xung đột với phase 07 plan quy tắc | M | M | 07 kia chờ 02 (blockedBy); 07 kia không sửa shell |
| Mất `aria-current` / skip link khi đổi markup | L | H | `app-shell.test.ts` + axe |
| Hydration lệch do theme | L | M | Giữ init script + `useSyncExternalStore`; build + mở trang thật kiểm console |
| Chuyển động mở menu gây layout shift | M | L | Probe đo rê/nhảy bố cục |

## Rollback
`git revert` commit phase (token 01 vẫn đứng, khung về dáng cũ trên token mới).

## Security Considerations
Không có init script theme (toggle đã bỏ); không thêm `dangerouslySetInnerHTML`.

## Next Steps
Phase 03. Báo plan quy tắc: phase 07 kia đã được mở khoá (01 + 02 xong).
- (plan i18n `261201-1739`): commit phase này mở khoá i18n 01 (sửa `lang`, provider, `generateMetadata` trong `app/layout.tsx`). Phase này **không** trích chữ; i18n 02 trích chữ khung sau 03.
