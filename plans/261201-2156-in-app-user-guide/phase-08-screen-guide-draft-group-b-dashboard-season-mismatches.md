# Phase 08 — Nháp trang con nhóm B: Dashboard, Season, một dịp, Sản phẩm lệch nguồn

## Context Links
- Khung + mẫu bảng + luật chữ: [phase-06](phase-06-screen-guide-structure-and-draft-template.md) · giọng văn: [guide-content-draft-vi.md](guide-content-draft-vi.md)
- Code (đọc, không sửa): `app/(pages)/{page.tsx,season/page.tsx,season/[slug]/page.tsx,mismatches/page.tsx}`; `components/features/{dashboard,season,mismatches}/**`; `components/status/data-freshness.tsx`
- Chữ trên màn: `messages/vi/{dashboard,season,mismatches,odoo-values,common}.json`
- Bằng chứng: E2E `dashboard.spec.ts`; `docs/business-rules/SEASONS.md`; `lib/season/holidays.ts` (90 ngày, 7 ngày — chỉ đọc)

## Overview
P2 · pending · 3h · chờ phase 06. Song song với 07, 09, 10. Người dùng duyệt riêng nhóm B.

## Key Insights
- Dashboard có nhiều khối số liệu (việc nên làm, tuổi dữ liệu, sức khoẻ catalog, bản đồ nhiệt collection, ô review, job gần đây, Done bị mở lại, thiếu tham chiếu, giá trị Odoo mới) → mục `blocks` + `numbers` là phần chính; mỗi số phải nói đếm cái gì, trong phạm vi nào (mọi collection đã quét? chỉ đang bán?).
- Ngưỡng độ mới: Catalog/Link trang chủ 24 giờ, Odoo 14 ngày, Lịch lễ 7 ngày (`data-age-bar.tsx`) — chép số, ghi đối chiếu (phase 06: không thêm export).
- Season: dịp trong 90 ngày tới; phần A (collection theo mùa) và phần B (sản phẩm Odoo chưa có collection). `season-detail` phần B dùng bảng sản phẩm giống một collection → chỉ nói khác biệt + link `/guide/collection-detail#columns`.
- Mismatches: các nhóm lệch (chỉ trên trang live, chỉ trong Shopify, không có trong Odoo, trùng tên) — mỗi nhóm nói vì sao xảy ra và nên làm gì, chỉ khi code/spec chứng minh được.

## Requirements
- File `guide-screens-draft-b-dashboard-season-mismatches.md` theo mẫu phase 06; 4 trang con: `dashboard`, `season`, `season-detail`, `mismatches`.
- Mỗi khối Dashboard, mỗi cột (`dashboard.*.columns`, `season.*.columns`, `mismatches.columns`), mỗi nút (Làm mới catalog, Xuất Excel mọi collection đã quét, Làm mới lịch lễ, Làm mới danh sách và check, thẻ nhóm…) có một dòng.
- `states`: chưa có dữ liệu (lần đầu), dữ liệu cũ, lịch lễ cũ, không có dịp trong 90 ngày, nhóm lệch rỗng, quy tắc lỗi khoá nút.
- ≤ 1.500 âm tiết/trang con.

## Related Code Files
Tạo: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-2156-in-app-user-guide/guide-screens-draft-b-dashboard-season-mismatches.md`. Chỉ đọc mọi file khác.

## Implementation Steps
1. Mở 4 màn trên dev server (dữ liệu dev) + đọc component; lập danh sách khối/cột/nút.
2. Viết bảng; mỗi số liệu ghi đếm gì + đối chiếu hàm/khối tính (`load-dashboard.ts`, `load-season.ts`, `load-mismatches.ts` chỉ đọc).
3. Soát luật chữ + độ dài như phase 07 bước 3.
4. Người dùng duyệt; ghi "Duyệt <ngày>".

## Todo List
- [ ] Danh sách khối/cột/nút 4 màn
- [ ] Nháp `dashboard`, `season`, `season-detail`, `mismatches`
- [ ] Soát luật chữ + độ dài
- [ ] Người dùng duyệt nhóm B

## Success Criteria
Như phase 07 (đối chiếu có thật, 0 "?", mọi khoá `columns.*` của nhóm có dòng hoặc lý do bỏ, người dùng duyệt).

## Scope Contract
- **Changed**: một file nháp. **Impacted**: không gì trong app.
- **Will verify**: đối chiếu từng câu; đếm khối/cột với code. **Deliberately skipped**: test — không code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Giải thích sai phạm vi số đếm Dashboard | M | H | Đối chiếu tới loader; câu ghi rõ phạm vi |
| Lời khuyên cho nhóm lệch không có trong code | M | M | Chỉ viết "nên làm gì" khi có spec/README; còn lại chỉ mô tả |

## Security Considerations
Như phase 07.

## Next Steps
Duyệt → phase 12 nhập nhóm B.
