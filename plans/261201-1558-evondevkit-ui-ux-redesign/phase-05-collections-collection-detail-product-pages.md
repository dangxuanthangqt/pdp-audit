# Phase 05 — Collections → collection detail → product detail

## Context Links
- [page-phase-procedure.md](page-phase-procedure.md)
- Skill: `references/review.md`, `references/layouts/app.md` (Tra mục theo tên), `references/checklist.md` (`--stress`)
- App: `app/(pages)/collections/{page.tsx,[handle]/page.tsx}`, `app/(pages)/products/{page.tsx,[handle]/page.tsx}`, `components/features/{collections,collection-detail,listing,product-detail}/*`
- Hợp đồng: `docs/design-system.md` (Listing payload, DataTable full-width rows, AutosaveNote, Breadcrumbs `detailCrumbs`)
- Test: `tests/unit/pages/{listing-rows,listing-table,listing-table-speed,listing-thumbnails-plain-img,listing-wire-round-trip,deferred-image-detail,review-suggestions-ui,autosave-note-unmount-flush,pages-render-direct,pages-render-read-model}.test.ts`; E2E `tests/e2e/{collection-review,done-reopen,export,jobs-offline-429,image-check}.spec.ts` (image-check mở `/products/<handle>`), `accessibility.spec.ts` (bảng "Sản phẩm của collection Holiday Card Packs")

## Overview
P2 · pending · 12h · song song được với 04/07/08/09; **06 chờ phase này** (season dùng `listing/*`). Luồng việc chính của Vi: chọn collection → lọc dòng lỗi → review/ghi chú/Done → mở sản phẩm. Ba route, ba commit, cổng riêng từng route, cùng một phiên.

## Key Insights
- `listing/*` là bảng nặng nhất (nhóm theo sản phẩm, dòng full-width, chi tiết tải trễ, thumbnail 36px `unoptimized`, ghi chú autosave, thu gọn nhớ theo trình duyệt). Chỉ đổi class/markup; mọi hook `use-*` và `listing-rows.ts`, `listing-filters.ts`, `listing-context.tsx` (logic) không đụng.
- `bubble-table.tsx` có chữ do phase 06 plan quy tắc đổi → luật mục 6 quy trình chung.
- `/products` chỉ redirect → không có giao diện.

## Requirements
Giữ tên bảng, nhãn ô lọc, nhãn nút review/Done/xuất Excel, `?q=`, `show_done=1`. Probe `--stress` cả ba route (tên sản phẩm ~60 ký tự, SKU dài, giá 9 chữ số). Bảng vẫn < 200 `tr`.

## Architecture
Server page → `load-collection.ts` / `load-product.ts` (không đụng) → `WireListingTable` (giải mã wire) → DataTable. Chi tiết dòng qua `GET /api/products/<handle>` (không đổi).

## Related Code Files
Sửa (chỉ `.tsx` trình bày): `components/features/collections/{collections-table,collections-toolbar}.tsx`, `components/features/collection-detail/{bubble-table,collection-actions,collection-summary}.tsx`, `components/features/listing/{check-details,check-row-cells,deferred-check-details,listing-columns,listing-filter-bar,listing-pager,listing-table,product-header-cells,product-header-row,product-listing,wire-listing-table}.tsx`, `components/features/product-detail/{image-check-slot,product-checks-table,product-facts,product-gallery,product-history,product-work-area}.tsx`, các `page.tsx` ở trên. Không đụng: `*.ts` logic (`collections-filters`, `listing-rows`, `listing-filters`, `use-*`, `load-*`), `listing-context.tsx`.
- i18n (plan i18n `261201-1739`): thêm `messages/{vi,en}/{collections,collection-detail,listing,product-detail}.json` (§8 page-phase-procedure, commit riêng); ~~blockedBy i18n 02~~ — làm trước i18n 02 như phase 04 (người dùng 01/12), chữ giữ nguyên, trích chữ ba route dời sang plan i18n.

## Implementation Steps
1. Quy trình chung bước 1. 2. Ba lượt skill nối tiếp: `http://127.0.0.1:3000/collections`, `/collections/holiday-card-packs`, `/products/<handle một sản phẩm FAIL của collection đó>`; mỗi lượt lệnh mẫu + file sở hữu của route. 3. Mỗi lượt: cổng → dựng → probe light/stress ≤3 vòng → kiểm chứng → commit riêng (`feat(ui): rebuild /collections …`, `… collection detail …`, `… product detail …`). 4. Báo Vi sau cả ba (một luồng).

## Todo List
- [ ] `/collections`
- [ ] `/collections/[handle]` (listing)
- [ ] `/products/[handle]`
- [ ] Test + E2E + axe; log Vi
- [ ] Nút/link/`summary` trong dòng listing rê `hover:bg-foreground/8` (I10), không dùng `bg-muted` trùng màu dòng rê mới của DataTable (probe phase 03 `/collections` P15–P22)

## Success Criteria
Vitest các test ở Context Links + `tests/unit/ui` xanh; `collection-review`, `done-reopen`, `export`, `jobs-offline-429`, `image-check`, `accessibility` xanh; probe 3 route 0 mã `P` (stress gồm); `listing-table-speed` xanh.

## Scope Contract
Changed: markup 3 route + listing · Impacted: 6 spec E2E, test listing/trang, season (dùng listing) · Will verify: như trên + ảnh `/season/<slug>` 1280 light sau khi đổi listing (chỉ nhìn, phase 06 sửa) · Deliberately skipped: parity, loader, API.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Hỏng đo chiều cao/autosave flush khi đổi markup dòng | M | H | `listing-table*`, `autosave-note-unmount-flush` tests; cuộn thật |
| Giẫm chữ `bubble-table.tsx` với 06 kia | M | L | Mục 6 quy trình chung |
| Skill đề xuất bỏ cột/thông tin | M | H | Dòng Cấu trúc bỏ thông tin không chọn sẵn; nghiệp vụ 1:1 → `bỏ N` |
| E2E đọc chữ trong ô bị đổi cấu trúc | M | M | Giữ text node + role; chạy spec mỗi route |

## Rollback
`git revert` từng commit route; listing revert kéo theo season nếu 06 đã dựng trên nó → revert 06 trước.

## Security Considerations
Thumbnail chỉ từ host đã cho phép (`next.config.ts`); không đổi `<a download>`.

## Next Steps
Phase 06.
