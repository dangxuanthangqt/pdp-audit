# Phase 06 — Tải Odoo thật, docs, chạy xác nhận

Priority P2 · Status pending · Effort 2.5h · Phụ thuộc: phase 01-05

## Context links
- `tests/e2e/odoo-upload.spec.ts`, `tests/e2e/support/odoo-export-files.ts`
- `app/api/sources/odoo/upload/route.ts`, `lib/jobs/odoo-upload.ts`, `lib/scan/odoo-imports.ts`, `lib/scan/odoo-upload-paths.ts`
- File thật: `data/odoo/uploads/*.xlsx` (hiện có `20261202-235304-…-Product_product.template_2026-11-11.xlsx`)
- `docs/dev-setup.md` mục "## E2E"

## Overview
Spec cuối: tải file Odoo thật qua trang Nguồn dữ liệu (chạy cuối vì thay dữ liệu Odoo của bản sao). Viết docs, chạy xác nhận toàn bộ.

## Requirements
- `06-odoo-upload-real-export.spec.ts` (không đi mạng):
  1. File = `E2E_REAL_ODOO_XLSX` hoặc file mới nhất (theo tên) trong `<data thật>/odoo/uploads/`. Không có → `test.skip` có lý do. Chỉ ĐỌC file gốc: chép vào `testInfo.outputPath` rồi tải bản chép (tên gốc giữ phần ngày để app đọc ngày xuất).
  2. Ghi `before = { imports: count(odoo_imports), products: count(odoo_products) }`.
  3. `/sources` → vùng "File Odoo" → chọn file → "Tải lên và kiểm tra" → chờ trạng thái cuối. Chấp nhận hai kết cục hợp lệ của app (đọc `lib/jobs/odoo-upload.ts` để lấy nhãn thật): nạp xong, hoặc "giống bản hiện tại / không có thay đổi". Mọi kết cục "Bị từ chối" với file thật → fail kèm lý do app đưa.
  4. Nạp xong → `odoo_imports` +1 với tên file; `odoo_products` > 0 và bằng số SKU khác rỗng trong file (đọc bằng `exceljs`, cột SKU theo bảng ánh xạ của app — import hằng số, không gõ tay); trang Nguồn dữ liệu hiện thời điểm nạp mới. Dashboard: tuổi dữ liệu Odoo == read model.
- Docs `docs/dev-setup.md`: mục mới "### E2E trên dữ liệu thật" ngay dưới E2E offline: lệnh, các biến (`E2E_REAL_SOURCE_DB`, `E2E_REAL_COLLECTIONS`, `E2E_REAL_MAX_PRODUCTS`, `E2E_REAL_STRICT`, `E2E_REAL_ODOO_XLSX`, `E2E_REAL_ALLOWED_HOSTS`, `E2E_SKIP_BUILD`, `E2E_KEEP_RUN_DIR`, `PDP_NEXT_DIST_DIR`), chốt an toàn, số request ước tính, chính sách 429, "không bao giờ chạy trong CI", dữ liệu nhạy cảm nằm ở đâu và bị xoá khi nào. Bảng lệnh đầu file thêm dòng `npm run test:e2e:real`.

## Related code files
- Tạo: `tests/e2e-real/06-odoo-upload-real-export.spec.ts`.
- Sửa: `docs/dev-setup.md`.

## Implementation steps
1. Đọc spec offline + `lib/jobs/odoo-upload.ts`; liệt kê các kết cục và nhãn.
2. Viết spec; đếm SKU file bằng hàm đọc của app nếu có export (`lib/sources` / `lib/scan/odoo-load.ts`) thay vì tự đọc — một nguồn sự thật.
3. Viết docs.
4. Chạy xác nhận (Scope Contract của plan): `npm run typecheck`, `npm run lint`, `npm run build` (không env), `npm run test:e2e`, `npm run test:e2e:real` × 2 khi app thật đang chạy cổng 3000; kiểm `.next/BUILD_ID` không đổi, run dir đã xoá, `git status` không có file dữ liệu.
5. Thử chốt an toàn: `E2E_REAL_SOURCE_DB` trỏ file trong run dir / `TMP` trong `./data` → từ chối.
6. Cập nhật status plan + phase.

## Todo
- [ ] Spec tải Odoo thật (2 kết cục hợp lệ)
- [ ] Docs dev-setup
- [ ] Cổng: typecheck, lint, build mặc định, E2E offline
- [ ] E2E thật × 2, app cổng 3000 không bị ảnh hưởng
- [ ] Thử chốt an toàn
- [ ] Cập nhật plan

## Success criteria
- Toàn bộ `tests/e2e-real` xanh hai lần liên tiếp (hoặc spec `@network` skip với lý do 429 rõ); tổng thời gian < 15 phút khi bỏ build.
- E2E offline xanh, `git diff tests/e2e` rỗng.

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| File thật trùng bản đã nạp → app không nạp | Cao / Thấp | Chấp nhận kết cục "không đổi" là hợp lệ, vẫn kiểm trạng thái hiển thị |
| File thật lớn, nạp lâu | Trung bình / Thấp | Timeout 3 phút cho spec này |
| Docs lệch code | Thấp / Thấp | Viết docs sau khi chạy xanh, tên biến lấy từ `real-run-paths.ts` |

## Security
File Odoo gốc chỉ đọc; bản chép nằm trong `test-results-real/` (gitignore, `*.xlsx` đã bị ignore toàn repo). Docs không chứa giá trị CF secret.

## Next steps
Sau khi xong: cân nhắc chạy định kỳ thủ công trước mỗi đợt cutover; không đưa vào CI.
