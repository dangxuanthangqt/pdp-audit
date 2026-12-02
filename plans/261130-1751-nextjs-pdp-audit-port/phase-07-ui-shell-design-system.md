---
phase: 7
title: "UI shell + design system (tokens.css, shadcn/ui, bảng dữ liệu, status badge)"
status: completed
priority: P2
effort: 8h
depends_on: [1]
parallel_group: B
test_policy: "component test (Vitest + Testing Library) cho StatusBadge, DataTable, BulkActionBar; a11y check axe; không dùng dữ liệu bịa — story/demo dùng fixture từ phase 00"
---

# Phase 07 — UI shell + design system

## Context Links
- Token: `design-system/pdp-audit/tokens.css`, `design-system/pdp-audit/color-tokens.md`
- Skill: `~/.claude/skills/ui-ux-pro-max/` (`SKILL.md`, `references/quick-reference.md`, `references/pro-rules.md`, `scripts/search.py`)
- Bản vẽ: "Màn hình và chỗ nhập input" (10 trang); `docs/business-rules/UI_SPEC.md`

## Overview
Dựng khung giao diện dùng chung trước khi làm trang: layout + điều hướng 10 trang, wiring token màu Lovepop vào Tailwind/shadcn, font, và bộ component nền (status badge, data table virtualized, bulk action bar, drawer, lightbox, job progress, toast). Chạy song song với phase 02–04.

## Key Insights
- Hướng thiết kế từ skill: "Minimalism & Swiss", density 8 (dashboard dày, spacing 8–32 px), variance 3, motion 2 (nhẹ, tôn trọng `prefers-reduced-motion`).
- Màu **chỉ** từ `tokens.css` (palette xanh/tối mặc định của skill đã bị loại). Component dùng token semantic `--color-*`, `--status-*`, không hex thô.
- Chữ: Fira Sans (body/bảng), Fira Code (SKU, giá, mã), Montserrat (heading, nút) qua `next/font` (self-host, chạy offline). Kiểm tra subset có dấu tiếng Việt cho nhãn UI tiếng Việt.
- Quy tắc UX bắt buộc: trạng thái không bao giờ chỉ bằng màu (icon Lucide + nhãn); tương phản ≥4.5:1; focus ring nhìn thấy (`--color-focus-ring`); target ≥44 px; bulk action = cột checkbox + action bar; bảng trong wrapper overflow; virtualize list dài; mọi action có loading/success feedback; SVG icon, không emoji.

## Requirements
- `app/globals.css` import `tokens.css` (copy vào `styles/tokens.css`), map sang Tailwind theme (`colors.primary = var(--color-primary)` …) và biến shadcn (`--primary`, `--ring`, `--radius`).
- Shell: sidebar/topnav 10 mục (Dashboard, Collections, Season, Sản phẩm lệch nguồn, Nguồn dữ liệu · Jobs, Kiểm tra ảnh, Quy tắc · Báo cáo, Cài đặt; chi tiết collection/sản phẩm là route con), breadcrumb, vùng banner cảnh báo (vd "lovepop.com đang chặn (429)"), skip-link.
- Component: `StatusBadge` (6 status: icon + label + token), `ReviewStatusSelect`, `DataTable` (TanStack Table + `@tanstack/react-virtual`, sticky header, chọn dòng, sort, cột cố định), `BulkActionBar`, `FilterBar` (state trong URL query), `Drawer`, `ImageLightbox` (bàn phím, alt text), `JobProgress` (poll), `EmptyState`, `DataFreshness`, toast.
- Nhãn UI tiếng Việt; reason/rule text giữ tiếng Anh như dữ liệu.

## Architecture
```
styles/tokens.css ─► app/globals.css (Tailwind v4 @theme / shadcn vars) ─► components/ui/* (shadcn, sinh bằng CLI rồi chỉnh token)
components/status/*      ─ StatusBadge, ReviewBadge, ResultChangedBadge
components/data-table/*  ─ DataTable, VirtualRows, ColumnHeader, SelectionColumn, BulkActionBar
components/shell/*       ─ AppShell, NavSidebar, PageHeader, Banner, Breadcrumbs
```

## Related Code Files
Tạo/sở hữu (owner 07): `styles/tokens.css`, `app/globals.css`, `app/layout.tsx` (thay stub phase 01), `components.json`, `components/ui/**`, `components/shell/**`, `components/status/**`, `components/data-table/**`, `components/media/image-lightbox.tsx`, `components/jobs/job-progress.tsx`, `lib/ui/{status-meta,cn,url-filters}.ts`, `tests/unit/ui/**`, `docs/design-system.md`.

## Implementation Steps
1. Đọc `SKILL.md`, `references/quick-reference.md`, `references/pro-rules.md`.
2. Chạy hướng dẫn trang/stack (dùng `/Users/dang.xuan.thang/.claude/skills/.venv/bin/python3`):
   - `scripts/search.py "data table dashboard" --stack nextjs`
   - `scripts/search.py "data table bulk actions" --stack shadcn`
   - `scripts/search.py "table virtualization filter" --domain ux`
   - `scripts/search.py "status badge accessibility" --domain ux`
   - `scripts/search.py "admin dashboard" --design-system --density 8 --variance 3 --motion 2 -p "PDP Audit"` (chỉ lấy spacing/typography/motion; **bỏ màu**)
   Ghi kết luận ngắn vào `docs/design-system.md`.
3. Tailwind + shadcn init; map token; font qua `next/font/google` (self-host lúc build).
4. `lib/ui/status-meta.ts`: status → {icon Lucide, nhãn, token fg/bg} (PASS CheckCircle2, FAIL XCircle, MANUAL Eye/Hand, NO_REFERENCE HelpCircle, SKIPPED MinusCircle, PENDING Clock).
5. Shell + nav + banner + skip-link; `prefers-reduced-motion` tắt transition.
6. DataTable virtualized (test 10.000 dòng mượt), selection + BulkActionBar, FilterBar ↔ URL.
7. Lightbox, Drawer, JobProgress (poll 2 s, dừng khi done/failed), toast cho mọi action.
8. Test component + axe (không vi phạm serious/critical).
9. Chạy **Pre-Delivery Checklist** trong `references/pro-rules.md` + phần web của `quick-reference.md`; ghi kết quả vào `docs/design-system.md`.

## Todo List
- [x] Đọc skill + chạy search.py, ghi kết luận (`docs/design-system.md`)
- [x] Token → Tailwind/shadcn, font (font verified trong Chromium)
- [x] Shell + nav + banner + breadcrumb (9 mục nav, xem kết quả)
- [x] StatusBadge + status-meta
- [x] DataTable virtualized + bulk bar + filter URL
- [x] Lightbox, drawer, job progress, toast
- [x] Test + axe (jsdom) + pre-delivery checklist (3 mục [~] còn lại, ghi trong doc)

## Success Criteria
- Không có hex màu ngoài `styles/tokens.css` (grep kiểm).
- Mọi cặp fg/bg đạt ≥4.5:1 (đã kiểm trong `color-tokens.md`; thêm test tự động cho status).
- DataTable 10.000 dòng: cuộn không giật, DOM < 200 dòng render.
- Keyboard: tab qua mọi control có focus ring; lightbox đóng bằng Esc.
- Pre-delivery checklist pass, ghi lại.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| shadcn default ghi đè màu token | TB | TB | Map biến shadcn sang token; grep hex |
| Font Google không tải khi offline | Thấp | Thấp | `next/font` self-host khi build |
| Virtual table + sticky header + a11y khó | TB | TB | role grid/table đúng, aria-rowcount, test bàn phím |

## Security Considerations
Không có dữ liệu nhạy cảm ở client ngoài dữ liệu đã hiển thị; ảnh từ Shopify CDN → khai `images.remotePatterns` chỉ `cdn.shopify.com`.

## Next Steps
Phase 08 (trang) và 09 (trang Kiểm tra ảnh) dùng các component này.

## Kết quả và sai lệch đã ship (01/12)
- Đã xác minh (reviewer fix-round tại b4cc49f, SEALED 9.6): `npm test` 1218/1218 gồm component + axe (serious/critical = 0) trên 11 component; không hex/rgb ngoài `styles/tokens.css` (grep -P, positive control 76 hit); test contrast token (text ≥4.5, non-text ≥3, 3 theme); DataTable jsdom 10.000 dòng → < 200 dòng DOM, chiều cao đo động (48/160 px).
- Chromium (dev server, trang 10.000 dòng tạm, đã xoá): 20–28 `tr` trong DOM, `aria-rowcount` 10001, scroll tới dòng 9999 được, không cell bị cắt; 41 lần nhảy 250 dòng trung bình 14 ms/frame.
- **Chưa chứng minh (không chặn "completed", chuyển follow-up):**
  - Hiệu năng production build chưa profile (chỉ dev); "cuộn không giật" mới đo ở dev.
  - axe trên browser thật chưa chạy (jsdom tắt `color-contrast`).
  - Giảm chuyển động theo cài đặt OS chưa thử trong browser; Dynamic Type 200% chưa stress.
  - Toast không tab tới được khi Drawer/Lightbox đang trap focus; ghi giới hạn trong doc, không đưa focus vào toast.
  - `next/font` tải Google lúc build: build cần mạng; Windows chưa kiểm.
- Nav: 9 mục (`lib/ui/nav-items.ts`). "Nguồn dữ liệu · Jobs" là một mục gộp 2 trang nên 9 mục phủ 10 trang của bản vẽ; 2 trang chi tiết (collection, product) là route con. 7 trang chưa tồn tại → link 404 đến phase 08/09.
- Scope drift:
  - Toast lỗi không tự tắt, `z-[60]`, `keepModalOpenForToasts` (W8/M1). Chi phí: thêm test click-outside, một cap toast có thể bỏ toast success.
  - Chiều cao dòng đo động thay cho 48 px cố định (W9). Chi phí: phase 08 phải browser-pass lại; virtualizer dùng `getItemKey` theo id.
  - `DataFreshness.now` bắt buộc (tránh hydration mismatch). Chi phí: trang phải truyền thời điểm request.
  - `RuleErrorsPanel` nằm trong shell (W4). Chi phí: trang phải gọi `loadAllRules()` (phase 08).
