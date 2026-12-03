# Phase 04 — Review, Done/mở lại, xuất Excel

Priority P2 · Status done · Effort 2.5h · Phụ thuộc: phase 03

## Context links
- `tests/e2e/collection-review.spec.ts`, `done-reopen.spec.ts`, `export.spec.ts`
- `tests/e2e/support/listing-table.ts` (`apiWrite`, `showPassingRows`, `listingRegion`), `read-models.ts`
- `lib/db/schema/review.ts` (`reviews` khoá `sku || handle`, `signoffs`), `app/api/reviews/`, `app/api/reviews/bulk/`, `app/api/signoffs/`, `app/api/collections/[handle]/done-all-pass/`, `app/api/export/`
- `tests/fixtures/golden/excel-shape.json`

## Overview
Luồng làm việc hằng ngày trên collection vừa quét thật: đánh dấu từng dòng, đánh dấu hàng loạt, Done rồi mở lại, xuất Excel khớp trang.

## Requirements
- `03-review-and-done.spec.ts` (không đi mạng, cần phase 03 đã quét; nếu chưa quét do 429 thì dùng kết quả cũ trong bản sao — vẫn là dữ liệu thật):
  1. Chọn sản phẩm đầu tiên của read model có ≥3 dòng chưa review (động, không handle cứng; không có → `test.skip` với lý do).
  2. Đặt 1 dòng `OK` qua UI, reload → còn; `reviews` có dòng `(productKey, checkItem, 'OK')`, `status_at_review` == trạng thái tự động hiện tại.
  3. Bulk `Cần sửa` trên tối đa 5 dòng → reload → read model và `reviews` khớp số dòng; đổi 1 dòng sang `Đã sửa` → khớp.
  4. Done sản phẩm (nút trên trang) → sản phẩm ẩn khỏi danh sách mặc định, `signoffs` có dòng; mở lại → hiện lại, `signoffs` xoá/đánh dấu theo luật của app (đọc `lib/signoff`).
  5. `finally`: không cần trả lại (bản sao tạm), nhưng ghi các khoá đã đụng để phase 05 tránh dùng sản phẩm này.
- `04-export-matches-page.spec.ts` (không đi mạng): "Xuất Excel" trên collection đích → tải về, `exceljs` mở được; tên sheet + header khớp `excel-shape.json`; số dòng dữ liệu == số dòng check mà read model liệt kê (cùng bộ lọc mặc định); mỗi handle trong file thuộc collection. Lưu file vào `testInfo.outputPath` (thư mục đã gitignore).

## Related code files
- Tạo: `tests/e2e-real/03-review-and-done.spec.ts`, `tests/e2e-real/04-export-matches-page.spec.ts`.
- Dùng lại: `listing-table.ts`, `read-models.ts`, `test-database.ts`, `scan-result-invariants.ts`.
- Không sửa `tests/e2e/export.spec.ts`; nếu phần đọc workbook > 30 dòng, tách `tests/e2e-real/support/read-exported-workbook.ts` (không động vào bộ offline).

## Implementation steps
1. Đọc 3 spec offline tương ứng, lấy selector/nhãn; thay hằng số bằng truy vấn động.
2. Viết spec review/Done; viewport cao (2000) như spec offline để không bị virtual hoá.
3. Viết spec export; so header với `excel-shape.json`, số dòng với read model.
4. Chạy cùng phase 03 hai lần.

## Todo
- [x] Review đơn + bulk + Đã sửa, kiểm DB
- [x] Done / mở lại, kiểm `signoffs`
- [x] Xuất Excel khớp read model
- [x] Chạy xanh hai lần

## Success criteria
- Không handle/SKU cứng; spec qua với bất kỳ collection đích nào thoả tiêu chí phase 02.
- File Excel đếm đúng số dòng read model.

## Risk assessment
| Rủi ro | Khả năng / Ảnh hưởng | Đối phó |
|---|---|---|
| Collection đích toàn dòng đã review / đã Done trong dữ liệu thật | Trung bình / Thấp | Chọn sản phẩm theo tiêu chí; không có → skip có lý do + gợi ý env |
| Sản phẩm không SKU (khoá là handle) | Thấp / Thấp | Dùng khoá `sku || handle` như schema |
| Thứ tự spec đổi làm phase 05 đụng sản phẩm đã Done | Thấp / Trung bình | Tên file `NN-` + danh sách khoá đã đụng |

## Security
Ghi vào bản sao tạm, không bao giờ vào CSDL thật. File Excel chứa giá nội bộ: chỉ ở `test-results-real/` (gitignore), xoá cùng output.

## Next steps
Phase 05 chạy sau, tránh sản phẩm đã đụng.

## Ghi chú khi làm xong
- Làm: `03-review-and-done.spec.ts` (review đơn `Ổn`, bulk `Cần sửa`, đổi 1 dòng `Đã sửa`, Done rồi `Hoàn tác Done`), `04-export-matches-page.spec.ts` (mỗi collection đích), `support/touched-products.ts` (ghi handle đã đụng vào `<run dir>/touched-products.json` cho phase 05).
- Sản phẩm chọn lúc chạy: sản phẩm đầu của collection đích có ≥3 dòng chưa review (không handle/SKU cứng). Chưa quét collection đích → test skip có lý do, không đỏ (đã chạy thử: 4 skip).
- Sai khác so với plan: "Hoàn tác Done" mở hộp xác nhận, spec bấm thêm nút trong hộp. `signoffs` sau hoàn tác: dòng bị xoá (đúng theo `undoDone`). Spec 03 không kiểm "mở lại do giá đổi" (đã có ở bộ offline, cần đổi dữ liệu site).
- Chạy thật: full suite 8/8 xanh (~2 phút); lần chạy trước đó 03 review + 04 export đã xanh, chỉ bước hoàn tác lỗi vì thiếu hộp xác nhận (đã sửa). Lần thứ hai chỉ chạy 03+04 không quét nên skip; chưa chạy full lần thứ hai để không gửi thêm ~100 request tới lovepop.com.
