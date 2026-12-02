# Phase 09 — Nháp trang con nhóm C: Nguồn dữ liệu · Jobs, Cài đặt, Kiểm tra ảnh

## Context Links
- Khung + mẫu bảng + luật chữ: [phase-06](phase-06-screen-guide-structure-and-draft-template.md) · giọng văn: [guide-content-draft-vi.md](guide-content-draft-vi.md)
- Code (đọc, không sửa): `app/(pages)/{sources,settings,image-check}/page.tsx`; `components/features/{sources,settings,image-check}/**`; `components/jobs/**`; `components/features/shared/{job-launcher,rule-status}.tsx`
- Chữ trên màn: `messages/vi/{sources,settings,image-check,common,errors}.json`
- Bằng chứng: E2E `odoo-upload.spec.ts`, `jobs-offline-429.spec.ts`, `image-check.spec.ts`; `tests/unit/pages/rate-limit-banner-and-backup.test.ts`; `docs/spec/01-du-lieu-dau-vao.md`, `docs/image-check/*`

## Overview
P2 · pending · 3.5h · chờ phase 06. Song song với 07, 08, 10. Người dùng duyệt riêng nhóm C.

## Key Insights
- Nguồn dữ liệu · Jobs: tải file Odoo (giới hạn 50 MB, thay toàn bộ dữ liệu cũ chỉ khi đọc xong), lịch sử nạp (**Bị từ chối**), chạy job (quét, ô **Offline (dùng cache)**, làm mới catalog/lịch lễ), job đang chạy, lịch sử job, log chặn 429 (cửa sổ 1 giờ, **Tải log để gửi IT**).
- Kiểm tra ảnh là luồng 3 bước (**Chuẩn bị** → chạy trong Claude Code, nút **Sao chép** → **Nhập kết quả**) + bảng độ chính xác + đánh giá **Đúng/Sai**. Tên "Claude Code" có trên màn → được nhắc; lệnh cụ thể thì không chép vào hướng dẫn (chỉ nói "nút Sao chép").
- Cài đặt: cấu hình đang dùng (chỉ xem) + **Sao lưu database ngay** ("các bản mới nhất", không ghi số 10 — Q6 phase 02).
- Cấm nhắc cách app khởi động; sự cố "worker không nhận job" chỉ nói "báo người phụ trách bật lại app" (giữ chữ phase 02).

## Requirements
- File `guide-screens-draft-c-sources-settings-image-check.md` theo mẫu phase 06; 3 trang con: `sources`, `settings`, `image-check`.
- Mỗi khối/cột (`sources.*.columns`, `image-check.*.columns`), nút, ô tích, mỗi trạng thái job có một dòng; mỗi lý do file Odoo bị từ chối; mỗi kiểu nhập kết quả ảnh bị từ chối (cả file / từng dòng) nếu code phân biệt.
- `states`: chưa nạp Odoo, file bị từ chối, job đứng ở Đang chờ, job thất bại, đang bị chặn 429, quy tắc lỗi khoá nút, chưa chuẩn bị kiểm tra ảnh, nhập thất bại.
- ≤ 1.500 âm tiết/trang con (`image-check` có thể tới 1.800 — ghi lý do nếu vượt).

## Related Code Files
Tạo: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-2156-in-app-user-guide/guide-screens-draft-c-sources-settings-image-check.md`. Chỉ đọc mọi file khác.

## Implementation Steps
1. Mở 3 màn trên dev server (dữ liệu dev; không bấm nút chạy job thật tới lovepop.com) + đọc component; lập danh sách.
2. Viết bảng; trạng thái/lý do lấy từ `messages/vi` + E2E.
3. Soát luật chữ (đặc biệt: không lệnh, không đường dẫn thư mục sao lưu, không cách khởi động app) + độ dài.
4. Người dùng duyệt; ghi "Duyệt <ngày>".

## Todo List
- [ ] Danh sách khối/cột/nút 3 màn
- [ ] Nháp `sources`, `settings`, `image-check`
- [ ] Soát luật chữ + độ dài
- [ ] Người dùng duyệt nhóm C

## Success Criteria
Như phase 07.

## Scope Contract
- **Changed**: một file nháp. **Impacted**: không gì trong app.
- **Will verify**: đối chiếu từng câu. **Deliberately skipped**: test — không code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Lộ chi tiết kỹ thuật (lệnh, đường dẫn) khi giải thích Kiểm tra ảnh/sao lưu | M | M | Chỉ tên nút; soát chuỗi cấm |
| Luồng Kiểm tra ảnh đổi khi có plan mới | L | M | §9 bước 6 bắt sửa `guide-screen-image-check.json` |

## Security Considerations
Không ghi đường dẫn thư mục dữ liệu/sao lưu, khoá API, tên máy.

## Next Steps
Duyệt → phase 12 nhập nhóm C.
