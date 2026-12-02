# Lỗi giao diện tìm thấy khi viết hướng dẫn chi tiết (02/12)

Nguồn: 4 agent viết nháp nhóm A–D (đọc code tại `4d26522`, xem màn bằng GET). **Chưa sửa gì.** Hướng dẫn tả đúng màn hiện tại; sửa dòng nào thì phải sửa luôn câu tương ứng trong `messages/*/guide-screen-*.json` (§9 bước 6). Người dùng chọn dòng nào làm.

**02/12 — người dùng chọn: sửa hết loại Chữ** = dòng 2, 5 (chỉ phần câu trong hộp xác nhận), 8, 12, 13, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 28, 30, 32 (18 dòng). Làm **sau khi commit trang con** (phase 11–12), một đợt riêng, mỗi dòng sửa kèm câu tương ứng trong `guide-screen-*.json`/`guide.json`. Loại Logic và Thô: chưa chọn.

Loại: **Logic** = đổi hành vi/cách đếm (cần Vi xác nhận) · **Chữ** = đổi câu chữ hiển thị · **Thô** = dữ liệu/khoá kỹ thuật lộ ra màn.

| # | Màn | Loại | Vấn đề | Gợi ý |
|---|---|---|---|---|
| 1 | Báo cáo | Logic | Xuất "Mọi collection đã quét" bỏ qua Nhóm check, Kết quả, Review, "Chỉ sản phẩm có vấn đề"; có cả sản phẩm Done | Áp bộ lọc cho mọi phạm vi, hoặc khoá bộ lọc khi chọn phạm vi này |
| 2 | Dashboard | Chữ | Ghi chú khối sức khoẻ catalog: "tính trên sản phẩm đã quét và chưa Done" — code tính cả Done ("Không cần xử lý") | Sửa ghi chú theo code — **đã sửa (02/12)** |
| 3 | Collections / collection | Logic | Cột Lỗi, Kiểm thủ công ở Collections không tính kiểm tra ảnh; số "có vấn đề" trong collection có tính → hai số lệch | Thống nhất cách đếm |
| 4 | Kiểm tra ảnh | Logic | Cấu hình không kiểm vẫn tính "Đã check"; sản phẩm Done hoặc không ảnh nằm mãi ở "Chờ check" | Loại khỏi mẫu số hoặc nhóm riêng (Vi xác nhận) |
| 5 | Collection | Logic/Chữ | "Done mọi sản phẩm PASS" bỏ qua bộ lọc, nằm trong hàng công cụ có lọc; hộp xác nhận không nói phạm vi cả collection | Hộp xác nhận nói rõ "cả collection" — **đã sửa (02/12)** |
| 6 | Nguồn dữ liệu | Logic | Banner "đã chặn N lần (HTTP 429)" đếm cả log → không bao giờ tắt; banner đầu trang thì tắt sau 1 giờ | Chỉ đếm trong cửa sổ 1 giờ như banner đầu trang |
| 7 | Nguồn dữ liệu | Logic | Quy tắc lỗi thì khoá cả "Làm mới catalog", "Làm mới lịch lễ" (chỉ quét/check cần dừng) | Chỉ khoá quét và check |
| 8 | Nguồn dữ liệu | Chữ | Một trạng thái hai tên: "Đang chờ" (lịch sử) và "Đang chờ worker nhận job" (tiến độ); "worker" là chữ kỹ thuật; khối "Đang chạy" có cả job đang chờ | Một tên chung, bỏ "worker" — **đã sửa (02/12)** |
| 9 | Kiểm tra ảnh | Thô | Bước 1 và dòng lô có "manifest", thư mục lô, mã phiên bản prompt; bước 3 hiện đường dẫn file kết quả | Ẩn hoặc gói vào "Chi tiết kỹ thuật" |
| 10 | Kiểm tra ảnh | Logic | Bước 3: file kết quả mới chỉ hiện sau khi tải lại trang | Nút "Tải lại danh sách" hoặc tự làm mới |
| 11 | Kiểm tra ảnh | Logic | Bấm Chuẩn bị lần nữa dời file kết quả cũ → kết quả chưa nhập không nhập được từ màn | Cảnh báo trước khi chuẩn bị lại, hoặc giữ file cũ |
| 12 | Collection | Chữ | Dòng gợi ý kiểm tra ảnh bảo gõ lệnh Claude Code, trong khi màn Kiểm tra ảnh có Chuẩn bị → Nhập kết quả | Trỏ sang màn Kiểm tra ảnh — **đã sửa (02/12)** |
| 13 | Sản phẩm | Chữ | Chưa kiểm ảnh: hiện "Chờ xử lý" kèm lý do tiếng Anh có lệnh; `productDetail.imageCheck.none` không bao giờ hiện | Hiện câu "chưa kiểm ảnh" thật — **đã sửa (02/12)** |
| 14 | Collection | Logic | "Shopify: 0 sản phẩm" khi danh sách Shopify chưa từng đọc (quét offline) | Hiện "chưa đọc" thay vì 0 |
| 15 | Sản phẩm | Chữ | Khối "Trên site (lovepop.com)" hiện Configuration và License lấy từ Odoo | Chuyển sang khối Odoo hoặc ghi nguồn — **đã sửa (02/12)** |
| 16 | Sản phẩm | Chữ | Breadcrumb "Sản phẩm" dẫn về Collections; tiêu đề khối "Done" cạnh nút "Done" | Breadcrumb về collection chứa nó; đổi tên khối — **đã sửa (02/12)** |
| 17 | Sản phẩm, dịp | Chữ | Handle/dịp sai → trang 404 mặc định tiếng Anh | Trang not-found của app (vi/en) — **đã sửa (02/12)** |
| 18 | Season | Thô | Cột "Còn", "Ngày" tiếng Anh ("in 3 days", "Fri 25 Dec 2026"); "title or handle matches: …" dưới phần A | Định dạng theo ngôn ngữ (plan i18n) |
| 19 | Season | Chữ | Đoạn giới thiệu nhiều thuật ngữ (catalog index, PDP, live grid); hàng "Seasonal collection" hiện "(docs/SEASONS.md)" | Viết lại câu thường; bỏ đường dẫn file — **đã sửa (02/12)** |
| 20 | Dịp | Chữ | Cảnh báo phần B vẫn hiện "0 danh sách … chưa tải" khi số là 0 | Ẩn vế có số 0 — **đã sửa (02/12)** |
| 21 | Dịp | Chữ | Phần B trống báo "không khớp bộ lọc" dù không có bộ lọc | Câu trống thật như Collections (`23eb1f4`) — **đã sửa (02/12)** |
| 22 | Dashboard | Chữ | "Đang thiếu" lặp chữ ("Assorted Pack · Assorted Pack · … non-license · non-license") | Bỏ trùng — **đã sửa (02/12)** |
| 23 | Dashboard | Chữ | Tiêu đề "Done bị mở lại vì site đổi" — dữ liệu Odoo đổi cũng mở lại | "vì dữ liệu đổi" — **đã sửa (02/12)** |
| 24 | Dashboard | Chữ | Gợi ý "Nạp lại file Odoo" ở Thiếu tham chiếu — thực ra thiếu giá tham chiếu trong quy tắc | Câu đúng nguyên nhân — **đã sửa (02/12)** |
| 25 | Lệch nguồn | Chữ | Cột Collection liệt kê mọi collection chứa sản phẩm, kể cả nơi không lệch | Ghi rõ tiêu đề cột hoặc chỉ nơi lệch — **đã sửa (02/12)** |
| 26 | Quy tắc › Lịch sử | Thô | Cột Cũ/Mới hiện dữ liệu lưu thô + nhãn "v1" | Hiện dạng đọc được |
| 27 | Quy tắc | Thô | "Nguồn Odoo đang nạp" dạng `file.xlsx|2026-11-12T09:41:09`; Giá trị Odoo mới hiện tên trường thô `product_configuration`; bộ lọc Đơn vị hiện khoá `product-types/…` | Tên đọc được |
| 28 | Quy tắc | Chữ | Banner "quy tắc cũ" có đường dẫn sao lưu và "theo hướng dẫn" (không tồn tại); bảng giá có nhãn viết cứng Non-license/License/single_item | Bỏ đường dẫn; đưa nhãn vào messages — **đã sửa (02/12)** |
| 29 | Quy tắc › Hồ sơ | Logic | Số theo nhóm không đổi khi lọc Audit/tìm kiếm, số cạnh tiêu đề bảng thì đổi | Đếm theo bộ lọc |
| 30 | Báo cáo | Chữ | Lựa chọn Nhóm check (Price, Name…) tiếng Anh | Dùng nhãn Việt — **đã sửa (02/12)** |
| 31 | Cài đặt | Thô | Hiện tên biến khoá Cloudflare, nhãn thô `old_sku_max` / `wreath_new_min` | Tên đọc được |
| 32 | /guide | Chữ | `guide.problems.rulesInvalid` in đậm **Chi tiết lỗi** — chữ chỉ trình đọc màn hình đọc | Dùng tên nhìn thấy được — **đã sửa (02/12)** |
| 33 | Collections | Logic | Danh sách xếp A–Z; người mới gặp ngay collection 12.176 sản phẩm chưa quét | Đưa collection đã quét lên trước (người dùng quyết) |
| 34 | Season · Dashboard | Logic | Lịch 7 ngày: season dùng >= (`lib/season/holidays.ts:74`, đủ 7 ngày là cũ), dashboard dùng > (`components/features/dashboard/data-age-bar.tsx:27`, quá 168 giờ). Hướng dẫn ghi đúng theo từng màn | Dùng chung một ngưỡng (người dùng quyết) |

## Kết quả (02/12) — 18 dòng Chữ đã sửa

Nhánh `text-fixes-18` (worktree `pdp-audit-web-text-fixes`, chưa commit). Các dòng 2, 5 (chỉ câu trong hộp xác nhận), 8, 12, 13, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 28, 30, 32 đã sửa đúng như bản đề xuất `text-fixes-proposal-18-rows.md`; mỗi dòng kèm câu hướng dẫn tương ứng (vi + en). Các dòng 1, 3, 4, 6, 7, 9, 10, 11, 14, 18, 26, 27, 29, 31, 33, 34 không đụng tới.
Quyết định: dòng 15 = phương án B (ghi nguồn "(Odoo)"); dòng 16 = chỉ đổi nhãn breadcrumb thành "Collections" và tên khối Done thành "Tình trạng"/"Status"; dòng 17 = một trang `app/not-found.tsx` chung; dòng 19 = bỏ cả hai đường dẫn khỏi câu quy tắc (ghi ở `docs/decisions/python-deviations.md` mục 18, sửa `docs/spec/04` mục 10 và `docs/spec/05` mục 8); dòng 13 = chỉ đổi khung Đúng/Sai ảnh; dòng 28 = bỏ vế sao lưu ở cả RULES_STALE và RULES_EMPTY; dòng 30 = Việt hoá ở cả 3 chỗ, tên sheet Excel giữ tiếng Anh.
Chạy E2E còn lại cho người điều phối (agent không chạy Playwright).
