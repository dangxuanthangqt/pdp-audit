---
phase: 8
title: "UI pages: Dashboard, Collections, Collection detail, Product, Season, Mismatches, Sources/Jobs, Rules/Reports, Settings"
status: completed
priority: P2
effort: 20h
depends_on: [2, 7]
soft_depends_on: [5, 6]   # bước wiring API/read model thật
parallel_group: D
test_policy: "component/page test cho logic hiển thị (filter, collapse PASS, bulk); E2E ở phase 10; không mock dữ liệu bịa — dev trên DB đã migrate (phase 06) hoặc fixture P0"
---

# Phase 08 — UI pages

## Context Links
- Bản vẽ: "Màn hình và chỗ nhập input" (bảng 10 trang), "Luồng 3: review, Done và mở lại", "Season", "Nguồn dữ liệu"
- `docs/business-rules/UI_SPEC.md` (filters, PDP list, review, Done, Excel), `docs/business-rules/SEASONS.md`
- Contract: `lib/views/types.ts` (02); component: phase 07; read model + API: phase 06; jobs API: phase 05
- Python UI tham khảo: `lovepop-pdp-audit/audit/web/templates/`, `audit/web/static/`

## Overview
Dựng 9 trang (trang Kiểm tra ảnh thuộc phase 09) bằng Server Components đọc read model, Client Components cho tương tác. Dựng UI theo contract DTO trước; nối read model/API thật khi 05/06 xong.

## Key Insights
- Collection detail là màn hình làm việc chính: sp theo **thứ tự grid thật**, mỗi check 1 dòng (Trên site · Quy tắc · Kết quả · Review · Ghi chú), dòng PASS thu gọn, filter trong URL, bulk review, Done, "Done mọi sp PASS", Rescan (tạo job), bảng bubble ("bubble X trên Y").
- Collections mặc định chỉ on-site + bubble; "hiện tất cả" mở 577.
- Mismatches: chỉ trên grid · chỉ trong Shopify · có trên site nhưng không có trong Odoo · trùng tên. **Không** liệt kê SKU chỉ có trong Odoo.
- Done ẩn sp khỏi danh sách (có toggle `show_done`); Done bị mở lại hiện diff + lên Dashboard.
- Mọi action: optimistic hoặc pending state + toast thành công/thất bại; rollback khi API lỗi.

## Requirements (từng trang)
| Trang | Route | Nội dung bắt buộc |
|---|---|---|
| Dashboard | `/` | Panel season 90 ngày (Part A/B, số FAIL/MANUAL/Done), tile tổng, Done bị mở lại, "Thiếu giá tham chiếu" (NO_REFERENCE gom nhóm), tuổi dữ liệu (catalog, Odoo, link home page, lịch lễ) |
| Collections | `/collections` | Tìm, sort, "chỉ đã scan", "hiện tất cả"; cột số sp, FAIL, MANUAL, ảnh chờ, tiến độ Done, lần scan cuối, bubble |
| Collection detail | `/collections/[handle]` | Như Key Insights; thumbnail + lightbox; filter (lỗi, nhóm, check, trạng thái, review, config, tìm); bulk; Done/Undo/note; done-all-pass; Rescan online/offline + JobProgress; cờ grid_only/shopify_only |
| Product detail | `/products/[sku]` | Site vs Odoo cạnh nhau, ảnh, mọi check + review, Done + diff khi mở lại, "Quy tắc sai", lịch sử (check_results + review updated_at), badge "kết quả đã đổi", cảnh báo "Fixed vẫn FAIL"; khu Đúng/Sai ảnh để phase 09 cắm vào |
| Season | `/season/[slug]` | Nút "Làm mới danh sách và check" (job season); Part A collection list; Part B sp với dòng "Not yet in any <occasion> collection" |
| Mismatches | `/mismatches` | 4 nhóm, lọc theo nhóm |
| Sources · Jobs | `/sources` | Kéo thả Odoo .xlsx (kết quả validate + cảnh báo), Refresh catalog, Scan, Kiểm tra truy cập, lịch sử job, log 429 (bằng chứng IT) |
| Rules · Reports | `/rules`, `/reports` | Xem rule đọc từ YAML (read-only), danh sách "Quy tắc sai", form lọc + tải Excel |
| Settings | `/settings` | URL store, mapping cột Odoo (read-only hiển thị), tốc độ gọi, trạng thái secret header (đã cấu hình/chưa, không hiện giá trị). Không chỉnh rule |

## Architecture
```
app/(pages)/<route>/page.tsx (Server) ─► lib/views/* ─► DTO
        └► components/features/<page>/* (Client) ─► fetch /api/* (mutation) ─► router.refresh()
filters ↔ URL searchParams (lib/ui/url-filters.ts)
```

## Related Code Files
Tạo (owner 08): `app/(pages)/{page.tsx,collections/**,products/[sku]/**,season/[slug]/**,mismatches/**,sources/**,rules/**,reports/**,settings/**}`, `components/features/{dashboard,collections,collection-detail,product-detail,season,mismatches,sources,rules-reports,settings}/**`, `tests/unit/pages/**`.
Không sửa: `components/ui|shell|status|data-table` (phase 07 — đề xuất thay đổi qua owner), `app/(pages)/image-check/**` (phase 09).

## Implementation Steps
1. Chạy skill trước mỗi trang (dùng `/Users/dang.xuan.thang/.claude/skills/.venv/bin/python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py`): vd `"dashboard kpi tiles" --stack nextjs`, `"master detail table review" --domain ux`, `"file upload drag drop" --domain ux`, `"form settings" --stack shadcn`, `"empty state loading skeleton" --domain ux`. Ghi quyết định ngắn trong PR/commit.
2. Collection detail trước (giá trị cao nhất): bảng virtualized nhóm theo sp, dòng check, collapse PASS, filter URL, bulk review, Done.
3. Product detail.
4. Dashboard + Collections.
5. Sources · Jobs (upload, job buttons, lịch sử, log 429) — cần API phase 05.
6. Season, Mismatches.
7. Rules · Reports, Settings.
8. Wiring thật: thay dữ liệu dev bằng read model/API phase 05/06; test luồng review → refresh → badge.
9. Chạy Pre-Delivery Checklist của skill (`references/pro-rules.md` + `quick-reference.md`) cho từng trang; kiểm keyboard + axe.

## Todo List
- [x] Collection detail
- [x] Product detail
- [x] Dashboard, Collections
- [x] Sources · Jobs
- [x] Season, Mismatches
- [x] Rules · Reports, Settings
- [x] Wiring API/read model thật
- [x] Pre-delivery checklist + axe mỗi trang (axe 0 vi phạm, 10 trang, sáng/tối, Chrome thật)

## Kết quả đã ship (group D, 01/12)
Nguồn: tester-261201-0500 (10 trang → 200, không error boundary; `/collections/holiday-card-packs` 1.1 MB HTML), reviewer-261201-0530, số liệu do user báo cáo. Đối chiếu code: `app/(pages)/*` (không còn `app/page.tsx`; có `open/route.ts`, `global-error.tsx`, `season/[slug]`, `products/[handle]`), `lib/ui/job-result.ts`, `lib/ui/listing-wire.ts`, `lib/season/panel.ts`, `components/features/shared/autosave-note.tsx`.
- Trang nối read model thật (không dữ liệu dev). Thứ tự grid `holiday-card-packs` khớp Python 63/63 SKU theo position.
- Số FAIL / MANUAL / NO_REFERENCE trên trang bằng Python cùng DB (đếm khớp).
- Collection page: 87–106 ms, 571 KB (trước: 318 ms, 1.5 MB). Reviewer W2 đã xử lý: batch preload, `shown_rows` chỉ khi lọc, `detail_deferred`.
- Reviewer W1 (kết quả job không hiện): `job-result.ts` hiển thị message/lines; W3 (dashboard ghi mạng): panel chỉ đọc cache, `calendar_stale`; W4 (autosave mất ghi chú): flush khi unmount; W9 đo chiều cao dòng động.
- Trang `/products/[handle]` mở đúng sản phẩm; link trong grid dùng handle.

**Sai lệch so với plan (lý do → chi phí):**
- Host guard cho trang qua `proxy.ts` (user quyết định). Chi phí: thêm một lớp kiểm trước mỗi request.
- Lighthouse a11y ≥95 **chưa đo** → chuyển phase 10 (user quyết định). Tiêu chí này không đóng ở phase 08.
- Tiêu chí "filter < 200 ms" trên collection 500 sp × 17 dòng **chưa đo** → phase 10, đo bằng trình duyệt thật.
- Dashboard ~225 ms: tối ưu là tùy chọn, không chặn.

## Success Criteria
- Collection `holiday-card-packs` (migrate) hiển thị đúng thứ tự grid như bản Python (so danh sách SKU theo position).
- Số FAIL/MANUAL/NO_REFERENCE trên mỗi trang = bản Python cùng DB.
- Mọi action (review, bulk, Done, rescan, upload) có pending + toast; lỗi API không làm mất input.
- axe: 0 serious/critical; Lighthouse a11y ≥ 95 trên Dashboard và Collection detail.
- Collection 500 sp × 17 dòng: tương tác filter < 200 ms.

## Risk Assessment
| Rủi ro | Khả năng | Ảnh hưởng | Đối sách |
|---|---|---|---|
| Contract DTO đổi khi 06 làm thật | TB | TB | DTO Zod là nguồn duy nhất; đổi phải qua owner 02/06 |
| Bảng nhóm theo sp + virtualize phức tạp | TB | TB | Flatten thành dòng (header sp + dòng check) rồi virtualize |
| Vi không quen UI mới | TB | TB | Giữ nhãn/thuật ngữ cũ, cột cũ; chạy song song (phase 10) |

## Security Considerations
Escape mọi text từ site (title, mô tả) — React mặc định; không `dangerouslySetInnerHTML` cho `description_html` (hiển thị text hoặc sanitize). Không hiển thị secret.

## Next Steps
Phase 10 E2E trên các trang này.

## Follow-ups from group A review
Nguồn: reviewer-261130-2100 (đoạn "Plan follow-ups"). Owner: implementer nhóm D. Done khi: `/products/[handle]` mở đúng sản phẩm và thứ tự grid khớp Python.
- Route `/products/[handle]` thay `[sku]` (các dòng 37 và 52 ghi cũ). Link sản phẩm trong grid dùng handle.
- Lịch sử và badge "kết quả đã đổi" đọc `check_results` theo handle, `reviews` theo product_key.
- So thứ tự grid theo danh sách handle theo `position`. Dòng 77 so theo SKU là sai.

## Follow-ups from group B review
Owner: momorph-ui-implementer (UI) + owner wiring (implementer nhóm D). Done: mục nằm trong checklist và gate liên quan xanh.
- Xoá `app/page.tsx` (trùng `app/(pages)/page.tsx`).
- Route chi tiết theo handle (`[handle]`, không `[sku]`).
- `/season` index hoặc redirect.
- Nối `loadAllRules()` vào trang; thêm `app/global-error.tsx`.
- Browser-pass dòng đo động.
- FilterBar: toggle boolean + Suspense.
- Breadcrumb `/products`.
- `app/(pages)/open/route.ts`.
- Render server page có thể cần router context.
