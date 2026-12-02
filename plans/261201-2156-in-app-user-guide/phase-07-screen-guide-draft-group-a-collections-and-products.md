# Phase 07 — Nháp trang con nhóm A: Collections, một collection, một sản phẩm

## Context Links
- Khung + mẫu bảng + luật chữ: [phase-06](phase-06-screen-guide-structure-and-draft-template.md) (bắt buộc đọc trước)
- Giọng văn, cột đối chiếu: [guide-content-draft-vi.md](guide-content-draft-vi.md)
- Code (đọc, không sửa): `app/(pages)/collections/{page.tsx,[handle]/page.tsx}`, `app/(pages)/products/[handle]/page.tsx`, `app/(pages)/open/route.ts`; `components/features/{collections,collection-detail,listing,product-detail}/**`; dùng chung: `components/features/shared/{job-launcher,autosave-note,excel-download-link,rule-status}.tsx`, `components/status/**`, `components/data-table/bulk-action-bar.tsx`, `components/shell/open-collection-bar.tsx`
- Chữ trên màn: `messages/vi/{collections,collection-detail,listing,product-detail,common}.json`
- Bằng chứng hành vi: E2E `collection-review.spec.ts`, `done-reopen.spec.ts`, `export.spec.ts`, `jobs-offline-429.spec.ts`; `docs/spec/05-ket-qua-review-va-done.md`

## Overview
P2 · pending · 4h · chờ phase 06 (khung chốt). Chạy **song song** với 08, 09, 10 (mỗi nhóm một file nháp riêng). Nhóm lớn nhất: luồng chính hằng ngày (bảng listing ≈ 1.100 dòng code). Người dùng duyệt riêng nhóm này; duyệt xong thì phase 11 bắt đầu.

## Key Insights
- Bảng sản phẩm/dòng check (listing) giải thích đầy đủ ở `collection-detail` (cột, bộ lọc, gom/mở dòng, phân trang, chọn nhiều, review hàng loạt, Done/Hoàn tác); `season-detail` (nhóm B) chỉ link tới `#columns`/`#controls`.
- `product-detail` có bảng check riêng (cột **Quy tắc sai**), ảnh, so sánh site với Odoo, lịch sử, ô Kiểm tra ảnh — mỗi khối một mục.
- `/products` (không handle) chuyển về Collections → không có trang con riêng; nhắc ở `purpose` của `product-detail`.
- Cách tính cần viết bằng lời thường từ code: "Có vấn đề" (Lỗi/Kiểm thủ công/Thiếu tham chiếu), số lỗi trên Collections, "Lần quét cuối" + "· cũ" (24 giờ), Done mọi sản phẩm PASS (điều kiện), mở lại sau Done (ảnh chụp gồm site + Odoo), "Kết quả đã đổi từ lúc review".
- Bộ lọc/URL: nếu bộ lọc giữ trong địa chỉ trang (chia sẻ link được) thì nói; không thì không nhắc.

## Requirements
- File `guide-screens-draft-a-collections-and-products.md` (thư mục plan này) theo mẫu phase 06; 3 trang con: `collections`, `collection-detail`, `product-detail`; đủ 6 mục mỗi trang (mục không có gì thì ghi "không có" để người duyệt thấy đã xét).
- Mỗi cột bảng, mỗi nút/bộ lọc/ô tích/menu có trên màn đều có một dòng (đếm từ `listing-columns.tsx`, `listing-filter-bar.tsx`, `collection-actions.tsx`, `collections-toolbar.tsx`, `product-work-area.tsx`…); dòng nào cố ý bỏ thì ghi lý do ở cuối file.
- Mục `states`: rỗng lần đầu (→ Nguồn dữ liệu), chưa quét, lọc ra 0 dòng, quy tắc lỗi khoá nút quét, đang có job cùng loại, sản phẩm không có trong file Odoo, lỗi tải dữ liệu.
- ≤ 1.500 âm tiết/trang con.

## Related Code Files
Tạo: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-2156-in-app-user-guide/guide-screens-draft-a-collections-and-products.md`. Chỉ đọc mọi file khác.

## Implementation Steps
1. Mở từng màn trên dev server (dữ liệu dev, không DB thật của Vi) + đọc component để lập danh sách khối/cột/nút đầy đủ.
2. Viết bảng theo mẫu; mỗi câu có đối chiếu `file:dòng` hoặc tên test; khoá UI lấy từ `messages/vi/*.json`.
3. Soát luật chữ (phase 06) bằng tìm chuỗi: `Python`, `1:1`, `.bat`, `cửa sổ`, tên file, `npm`.
4. Gửi người dùng duyệt; ghi "Duyệt <ngày>" + chỗ sửa vào đầu file.

## Todo List
- [ ] Danh sách khối/cột/nút của 3 màn (đếm từ code)
- [ ] Nháp `collections`, `collection-detail`, `product-detail`
- [ ] Soát luật chữ + độ dài
- [ ] Người dùng duyệt nhóm A

## Success Criteria
Mọi dòng có đối chiếu `ls`/`grep` được; 0 "?" còn lại; mọi khoá `columns.*` của `collections`, `listing`, `product-detail` có dòng (hoặc lý do bỏ); người dùng ghi duyệt.

## Scope Contract
- **Changed**: một file nháp trong thư mục plan. **Impacted**: không gì trong app.
- **Will verify**: đối chiếu từng câu; đếm cột/nút với code. **Deliberately skipped**: test — không code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Mô tả sai cách tính (nhớ nhầm) | M | H | Đối chiếu bắt buộc; ưu tiên E2E + `docs/spec/05` |
| Phiên khác đang sửa listing → số dòng lệch | M | L | Ghi commit đọc ở đầu file; 11 soát lại |
| Quá dài vì listing nhiều chức năng | H | M | Gộp nút cùng nhóm (vd ba nút review) thành một dòng; người dùng cắt |

## Security Considerations
Ví dụ dùng tên collection/sản phẩm công khai trên site, không dữ liệu nội bộ Odoo (giá vốn…).

## Next Steps
Duyệt → phase 11 nhập nhóm A.
