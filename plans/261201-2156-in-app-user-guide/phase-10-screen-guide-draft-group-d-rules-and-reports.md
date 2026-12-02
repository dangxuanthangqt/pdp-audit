# Phase 10 — Nháp trang con nhóm D: Quy tắc (4 thẻ) và Báo cáo

## Context Links
- Khung + mẫu bảng + luật chữ: [phase-06](phase-06-screen-guide-structure-and-draft-template.md) · giọng văn: [guide-content-draft-vi.md](guide-content-draft-vi.md)
- Code (đọc, không sửa): `app/(pages)/rules/{page.tsx,catalog,shared,history}/page.tsx`, `app/(pages)/reports/page.tsx`; `components/features/rules-reports/**` (≈ 2.500 dòng); `components/features/shared/rule-status.tsx`
- Chữ trên màn: `messages/vi/{rules,reports,odoo-values,errors}.json`
- Bằng chứng: E2E `rules-browser.spec.ts`, `export.spec.ts`; `tests/unit/pages/rules-standard-pages.test.ts`; `docs/spec/*`
- Plan liên quan: `261202-0025-rule-import-and-editing` (sửa quy tắc trên giao diện, sau này)

## Overview
P2 · pending · 3.5h · chờ phase 06. Song song với 07, 08, 09. Người dùng duyệt riêng nhóm D.

## Key Insights
- Một trang con `rules` với 4 phần theo thẻ (**Hồ sơ sản phẩm**, **Danh mục quy tắc**, **Cấu hình chung**, **Lịch sử**); phần chung: Quy tắc hiện **chỉ xem**, băng trạng thái (**Quy tắc đang có lỗi…**, **Đang hiện quy tắc tốt gần nhất…**), nguồn gốc quy tắc.
- Trang Quy tắc có khối hiện nguồn gốc quy tắc từ công cụ cũ (`python-source-block.tsx`) → hướng dẫn **không** nhắc tên ngôn ngữ/công cụ cũ; nếu cần, gọi là "nguồn gốc quy tắc" đúng chữ trên màn (tra `rules.json`); chữ trên màn có từ cấm → ghi "?" hỏi người dùng, không tự đổi chữ UI.
- Hồ sơ sản phẩm có bảng giá theo cấu hình (cách tính giá bằng lời thường), mẫu tên, Cover/Inside; Danh mục quy tắc theo nhóm (Giá, Tên, Mô tả, Mùa vụ, Ảnh…); Lịch sử: lỗi quy tắc hiện tại, giá trị Odoo mới, ai đổi gì khi nào.
- Báo cáo: phạm vi (mọi collection đã quét / một collection / một mùa), bộ lọc, Xuất Excel, danh sách **Quy tắc sai**.
- Plan `261202-0025` sẽ thêm sửa quy tắc → trang con viết cho bản chỉ xem; plan kia sửa `guide-screen-rules.json` theo §9 bước 6 (ghi chú vào plan kia ở phase 12).

## Requirements
- File `guide-screens-draft-d-rules-and-reports.md` theo mẫu phase 06; trang con `rules` (mục `purpose` chung + 4 phần, mỗi phần các mục 2–6) và `reports`.
- Mỗi cột (`rules.*.columns`, `reports.*.columns`, `odoo-values.*.columns`), nút, bộ lọc, ô chọn phạm vi có một dòng.
- `states`: quy tắc lỗi (khoá quét), đang dùng bản tốt gần nhất, không có giá trị Odoo mới, chưa có thay đổi, báo cáo rỗng theo bộ lọc, chưa có dòng Quy tắc sai.
- `rules` ≤ 2.200 âm tiết (4 phần), `reports` ≤ 1.000.

## Related Code Files
Tạo: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-2156-in-app-user-guide/guide-screens-draft-d-rules-and-reports.md`. Chỉ đọc mọi file khác.

## Implementation Steps
1. Mở 4 thẻ Quy tắc + Báo cáo trên dev server (dữ liệu dev) + đọc component/view model; lập danh sách.
2. Viết bảng; cách tính giá/mẫu tên diễn giải từ view model (`product-type-price-view-model.ts`, `rule-standard-view-model.ts` chỉ đọc), có ví dụ số lấy từ dữ liệu dev.
3. Soát luật chữ (đặc biệt chuỗi cấm ở khối nguồn gốc) + độ dài.
4. Người dùng duyệt; ghi "Duyệt <ngày>".

## Todo List
- [ ] Danh sách khối/cột/nút 4 thẻ + Báo cáo
- [ ] Nháp `rules` (4 phần), `reports`
- [ ] Soát luật chữ + độ dài
- [ ] Người dùng duyệt nhóm D

## Success Criteria
Như phase 07; thêm: 0 chuỗi cấm kể cả khi diễn giải khối nguồn gốc quy tắc.

## Scope Contract
- **Changed**: một file nháp. **Impacted**: không gì trong app.
- **Will verify**: đối chiếu từng câu. **Deliberately skipped**: test — không code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Diễn giải cách tính giá sai | M | H | Đối chiếu view model + ví dụ số từ dữ liệu dev; người dùng duyệt |
| Trang Quy tắc đổi khi plan sửa quy tắc chạy | H | M | Ghi phụ thuộc vào plan `261202-0025`; §9 bước 6 |
| Trang con quá dài (4 thẻ) | M | M | Mục lục neo theo thẻ; gộp cột tương tự |

## Security Considerations
Không chép giá vốn/dữ liệu nội bộ; ví dụ giá dùng giá bán công khai.

## Next Steps
Duyệt → phase 12 nhập nhóm D.
