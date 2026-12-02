# Phase 07 — Đề xuất nhãn dễ hiểu (BẢN NHÁP của planner)

Trạng thái: **nháp, chưa dựng gì.** Phiên làm phase 07 kiểm lại từng dòng với code + probe trên bản chép dữ liệu, rồi gửi chủ dự án. Trả lời `ok` (nhận cột "Đề xuất"), hoặc sửa từng dòng (`3: …`).
Ví dụ lấy từ `rules/rules-seed.json` (02/12). Mã giá trị trong dữ liệu/tệp **không đổi**, chỉ đổi chữ hiển thị.

## 1. Cách tính giá (`labels.priceMethod`)
| # | Mã | Nhãn hiện tại | Đề xuất | Câu phụ (dưới lựa chọn) | Ví dụ thật (số hồ sơ) |
|---|---|---|---|---|---|
| 1 | `fixed` | Giá cố định | **Một giá** | Mọi sản phẩm loại này cùng một giá (bản có bản quyền có thể khác giá) | Bookmark Card, Bouquet (36) |
| 2 | `variants` | Theo biến thể | **Giá theo từng lựa chọn** | Mỗi lựa chọn trên trang (vd. kích cỡ) một giá | Ornament Card, Light & Music Card (5) |
| 3 | `wreath_age` | Wreath mới / cũ | **Vòng hoa: mẫu mới / mẫu cũ** | Mẫu mới và mẫu cũ giá khác nhau, chia theo mã SKU | Wreaths (2) |
| 4 | `nesting` | Lồng nhau | **Thiệp lồng: theo số lớp** | Giá theo các cách lồng được phép | Nesting Card (1) |
| 5 | `peer_mode` | Theo sản phẩm cùng loại | **Không có bảng giá: so với sản phẩm cùng loại** | Giá đúng = giá nhiều sản phẩm cùng loại dùng nhất | Centerpiece, Little Blooms (3) |
| 6 | `by_pack_size` | Theo cỡ pack | **Giá theo số cái trong gói** | Gói 4, gói 8… mỗi cỡ một giá | Gift Tag, Moments Card Pack (5) |
| 7 | `by_variant_keyword` | Theo từ khoá biến thể | **Giá theo chữ trong tên lựa chọn** | Tên lựa chọn chứa chữ nào thì dùng giá đó | Advent Calendar (2) |
| 8 | `pack` | Theo pack | **Gói / bộ quà** | Gói nhiều món, bộ thiệp + hoa | Assorted Pack, Bouquet & Card Bundle (12) |

## 2. Cover / Inside trong mô tả (`labels.coverInside`)
| # | Mã | Hiện tại | Đề xuất | Ví dụ |
|---|---|---|---|---|
| 9 | `auto` | Tự xác định | **Như thường lệ (cần Cover và Inside)** | 65 hồ sơ |
| 10 | `exempt` | Miễn | **Không cần Cover / Inside** | Moments Card, Nesting Card (5) |
| 11 | `old_exempt` | Miễn với SKU cũ | **Không cần với mẫu cũ** | Lovepop Card (1) |
| 12 | `front` | Chỉ mặt trước | **Cần thêm dòng Front** | Loooooong Card (1) |
| 13 | `required` | Bắt buộc | **Luôn cần Cover / Inside** | (0) |

## 3. Chữ khác
| # | Chỗ | Hiện tại | Đề xuất |
|---|---|---|---|
| 14 | `slug` | slug | **Mã trong đường dẫn** (vào "Nâng cao"; câu phụ: "tự tạo từ tên, thường không cần sửa") |
| 15 | "Kiểu giá" ở mỗi ô giá | Kiểu giá | bỏ; thay bằng 3 lựa chọn: **Có giá · Không bán bản này · Chưa xác nhận giá** |
| 16 | `colNonLicense` / `colLicense` | Non-license / License | **Bản thường / Bản có bản quyền** |
| 17 | `nameKind.patterns` / `pattern_set` / `pass_all` | Mẫu riêng / Bộ mẫu chung / Không kiểm tên | **Mẫu tên riêng / Dùng mẫu tên chung / Không kiểm tên** |
| 18 | Ký hiệu mẫu tên (phase 10) | `{name}`, `{n}`, `[…]` | bảng: `{name}` = "phần tên tự do", `{n}` = "một con số", `[…]` = "phần có cũng được, không có cũng được" |

## 4. Câu hỏi
- a. Giữ chữ tiếng Anh "Pack", "Wreath" (đội quen gọi) hay dịch hết? Đề xuất: dịch, giữ tên cấu hình nguyên.
- b. Dòng 5 dài — chấp nhận, hay rút còn "So với sản phẩm cùng loại"?
