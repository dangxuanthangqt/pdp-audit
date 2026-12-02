# Phase 03 — Component dùng chung nặng

## Context Links
- Skill: `references/components/{small-controls,choice-controls,input,button}.md`, `references/rules-state.md` (rỗng/tải/lỗi), `references/layouts/app.md` (Danh sách rỗng), `references/rules-color.md` (bảng trạng thái), `references/checklist.md` cổng 3 (`--stress`)
- App: `components/data-table/*`, `components/status/*`, `components/jobs/*`, `components/media/image-lightbox.tsx`, `components/features/shared/{panel,stat-tile,progress-bar,load-problem,confirm-dialog,job-launcher,excel-download-link,autosave-note,rule-status}.tsx`, `lib/ui/{status-meta,review-meta}.ts`
- Hợp đồng: `docs/design-system.md` mục DataTable, FilterBar, BulkActionBar, ReviewStatusSelect, AutosaveNote, JobProgress, ImageLightbox, Excel downloads, DataFreshness
- Test: `tests/unit/ui/{data-table,data-table-selection-and-heights,table-filter-header-extensions,filter-bar,bulk-action-bar,status-badge,job-progress,job-result-display,job-snapshot,image-lightbox,overlays-and-feedback}.test.ts`, `tests/unit/pages/{listing-table-speed,autosave-note-unmount-flush,job-result-panels,shared-client,server-client-boundary}.test.ts`

## Overview
P2 · pending · 12.5h. Đổi dáng mọi khối dùng chung mà các trang ráp lại, **không đụng hành vi**. Dựng trên trang `/design-system` (thêm khối cho từng component, mỗi trạng thái một ví dụ tĩnh) rồi soi trên route thật dùng nhiều nhất.

## Key Insights
- DataTable là chỗ dễ vỡ nhất: ảo hoá đo chiều cao (`measureElement`, `getItemKey` theo id), `rowHeight` chỉ là tối thiểu, không `overflow-hidden`/line clamp trong ô, container cuộn `relative`, `aria-rowcount`/`aria-rowindex`, `aria-sort`, chọn tất cả = mọi dòng, cắt chọn khi `data` đổi, `renderFullRow`, `getRowClassName`, `columnWidths`. Đổi padding/viền dòng không được làm hỏng đo (ảnh cố định cỡ).
- FilterBar: `<Suspense>` ở trang, `router.replace`, reset `page`; skill có thể muốn chip lọc/ô tìm theo `small-controls.md`, `input.md` — giữ `FilterField` (`search|select|toggle`) và URL.
- Status: luôn icon + nhãn (không chỉ màu), nhãn tiếng Việt từ `status-meta`; trạng thái lạ hiện trung tính. Chỉ đổi tone/hình badge (nền nhạt theo gu skill).
- Bóc tách sở hữu: `components/features/shared/{api-client,load-result,format}.ts` là logic → không đụng.

## Requirements
- Bảng 10.000 dòng vẫn < 200 `tr` trong DOM; dòng cao lẫn thấp không bị cắt; sticky header/cột nền đặc ở light.
- Trạng thái rỗng / đang tải / lỗi theo mẫu skill (`EmptyState`, `Skeleton`, `LoadProblem`) — chữ giữ nguyên.
- Vùng bấm theo skill (checkbox vẽ 16–20px được, vùng bấm ≥24px); `Button size="sm"` trong bulk bar theo chiều cao control của skill.
- Chuyển động lightbox/confirm theo `overlay.md`, có reduced-motion.

## Architecture
Trang server → loader → props thuần → các component này (client khi cần). Không đổi props/kiểu xuất; `/design-system` thêm khối "Bảng", "Lọc", "Thanh thao tác hàng loạt", "Trạng thái", "Tiến độ job", "Ảnh lớn", "Rỗng/Tải/Lỗi" dùng component thật với dữ liệu cố định trong trang (không phải dữ liệu nghiệp vụ mới).

## Related Code Files
- Sửa: `components/{data-table,status,jobs,media}/**`, `components/features/shared/*.tsx` (không `api-client.ts`, `load-result.ts`, `format.ts`), `lib/ui/{status-meta,review-meta}.ts` (icon/tone), `components/features/design-system/*` (thêm khối).
- Thêm (chủ dự án 2026-12-01, tách phase 07 plan quy tắc): (1) `components/features/shared/rule-status.tsx`: `RULES_INVALID_REASON` "Sửa file YAML trước" và tiêu đề banner "File luật hoặc cấu hình bị sai định dạng" đổi sang lời không nhắc file (quy tắc nay trong CSDL), ví dụ "Quy tắc đang có lỗi, quét và kiểm tra tạm dừng"; (2) `app/error.tsx:7` `RULE_ERROR = /\.ya?ml: /` không còn khớp dòng lỗi mới `product-types/x › path: msg` → khớp `/ › |\.ya?ml: /` (giữ dòng config cũ nếu còn) + test `tests/unit/ui/app-error.test.ts` thêm ca dòng `›` — ngoại lệ sở hữu (`app/error.tsx` thuộc 02 đã xong).
- Test: chỉ sửa assert **class**; assert hành vi (chọn, cắt chọn, đo, aria, toast) giữ nguyên.

## Implementation Steps
1. Lệnh: `/evon:ui-ux dựng lại theo gu skill, bỏ style cũ: component dùng chung (DataTable + FilterBar + BulkActionBar, StatusBadge/ReviewBadge/ReviewStatusSelect, JobProgress/JobResultBlock, ImageLightbox, EmptyState/Skeleton/LoadProblem, Panel/StatTile/ProgressBar, ConfirmDialog, ExcelDownloadLink, AutosaveNote). Xem tại http://127.0.0.1:3000/design-system và http://127.0.0.1:3000/collections/holiday-card-packs. Chỉ sửa components/{data-table,status,jobs,media}/**, components/features/shared/*.tsx, lib/ui/{status-meta,review-meta}.ts (icon/tone), components/features/design-system/*. Giữ nguyên hợp đồng trong docs/design-system.md (ảo hoá đo chiều cao, cắt chọn, URL filter, toast). Không viết chữ mới.`
2. Cổng → dựng → probe `/design-system` + `/collections/holiday-card-packs` `--sweep --stress` ≤3 vòng.
3. Kiểm: `npm test` đủ; `E2E_PYTHON_DB=<snapshot> npx playwright test` đủ; đo cuộn bảng 10.000 dòng như mục Performance evidence (Chromium, trang tạm, xoá sau).
4. Commit `feat(ui): rebuild shared table, status, job and media components in the evon style` (có thể tách 2–3 commit theo thư mục).

## Todo List
- [ ] DataTable + FilterBar + BulkActionBar
- [ ] Status, jobs, lightbox
- [ ] Shared panels + trạng thái rỗng/tải/lỗi
- [ ] Khối mới trên `/design-system`
- [ ] Test + E2E đủ + đo bảng 10.000 dòng
- [ ] ConfirmDialog dùng `dialogPanelClasses`… của `components/ui/dialog-classes.ts` (box đã duyệt ở cổng D9) (reviewer 261201-1743) W1
- [ ] Nút `disabled`/`loading` không còn hover (`enabled:hover:`) (reviewer 261201-1743) S1
- [ ] Probe nút trong ô bảng/BulkActionBar không bị co (`[overflow-wrap:anywhere]`) (reviewer 261201-1743) S2

## Success Criteria
`npm test` (gồm `listing-table-speed`, `data-table-selection-and-heights`) + 9 spec E2E exit 0; probe 0 mã `P` (hoặc mã chỗ bấm nhỏ trong bảng dày giữ lại có lý do) light + stress; bảng 10.000 dòng: < 200 `tr`, cuộn tới dòng 9999, không ô nào bị cắt.

## Scope Contract
- **Changed**: dáng các component dùng chung.
- **Impacted**: mọi trang có bảng, job, ảnh; test component; E2E (review, done-reopen, image-check, export, odoo-upload).
- **Will verify**: `npm test` đủ + E2E đủ (component nằm trong mọi luồng chính) + đo cuộn thật.
- **Deliberately skipped**: bố cục từng trang (04–10).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Padding/viền mới làm sai đo chiều cao → nhảy khi cuộn | M | H | Test đo + đo thật 10.000 dòng; ảnh cỡ cố định |
| Badge nền nhạt trượt tương phản | M | M | `status-contrast` (light) + probe |
| Sửa test hành vi cho "xanh" | L | H | Chỉ sửa assert class; review diff test |
| Component vượt 200 dòng | M | L | Tách file theo khối |

## Rollback
`git revert` từng commit thư mục.

## Security Considerations
Không đổi `api-client.ts`; `ExcelDownloadLink` giữ `<a download>` và tên file từ server.

## Next Steps
Mở các phase trang 04, 05, 07, 08, 09 (và 10 khi plan quy tắc 07 xong). Giao Vi đợt đầu (khung + component) kèm dòng `parallel-run-log.md`.
- (plan i18n `261201-1739`): phase này **không** trích chữ; sau commit, i18n 02 trích chữ `components/{ui,data-table,status,jobs,media}`, `features/shared`, `lib/ui` (nhãn thành khoá, bỏ trường `label` của meta) — phase trang 04–10 chỉ mở sau i18n 02.
