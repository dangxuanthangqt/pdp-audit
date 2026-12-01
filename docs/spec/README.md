# Đặc tả nghiệp vụ PDP Audit: cách so sánh và đánh giá sản phẩm

Đây là đặc tả **nghiệp vụ** của PDP Audit: app kiểm tra những gì, dựa trên dữ liệu nào, theo quy tắc nào và cho ra kết
luận gì. Cách cài đặt (hàm, bảng dữ liệu, cấu trúc code) thuộc về developer; developer làm theo đặc tả này.

**Mọi thay đổi hành vi của app phải cập nhật đặc tả này trong cùng một lần thay đổi.** Chỗ nào chưa chắc, đặc tả ghi là
câu hỏi mở cho nghiệp vụ, không đoán.

Quy ước: các thông báo hiển thị cho người dùng (tiếng Anh) được trích nguyên văn trong dấu backtick (kể cả khi chữ của app có kèm đoạn trong ngoặc trỏ tới tài liệu). Tên trường Odoo
(`retail_price`…), tên trạng thái và mã mục kiểm tra là tên dữ liệu, giữ nguyên.

## Mục lục

1. [Bức tranh tổng thể](#1-bức-tranh-tổng-thể)
2. [Kết quả của một mục kiểm tra](#2-kết-quả-của-một-mục-kiểm-tra)
3. [Sáu trạng thái](#3-sáu-trạng-thái)
4. [Các mục kiểm tra](#4-các-mục-kiểm-tra)
5. [Khi nào kiểm tra chạy](#5-khi-nào-kiểm-tra-chạy)
6. [Thuật ngữ](#6-thuật-ngữ)
7. [Các file của đặc tả](#7-các-file-của-đặc-tả)

## 1. Bức tranh tổng thể

Ba nguồn dữ liệu được ghép với nhau theo SKU. Ba nhóm kiểm tra (giá, tên, mô tả) chấm từng sản phẩm. Người duyệt xem kết
quả, ghi nhận duyệt và đánh dấu Done. Ngoài ra có kiểm tra ảnh (Claude Code chấm riêng) và khoảng trống mùa vụ.

```mermaid
flowchart LR
  S["Web lovepop.com<br/>(sản phẩm, giá, mô tả, Flash Sale)"]
  O["File xuất Odoo<br/>(loại sản phẩm, giá, bản quyền…)"]
  R["Quy tắc trong CSDL của app<br/>(hồ sơ loại sản phẩm, tham số chung)"]
  S --> J{"Ghép theo SKU"}
  O --> J
  J --> KG["Kiểm tra giá"]
  J --> KT["Kiểm tra tên"]
  J --> KM["Kiểm tra mô tả"]
  R --> KG
  R --> KT
  R --> KM
  KG --> KQ["Kết quả từng mục<br/>PASS / FAIL / MANUAL…"]
  KT --> KQ
  KM --> KQ
  S --> IMG["Kiểm tra ảnh<br/>(Claude Code chấm)"]
  IMG --> KQ
  O --> SG["Khoảng trống mùa vụ"]
  SG --> KQ
  KQ --> UI["Người duyệt: duyệt từng mục,<br/>đánh dấu Done"]
```

Chi tiết dữ liệu vào: [01](01-du-lieu-dau-vao.md).

## 2. Kết quả của một mục kiểm tra

Mỗi mục kiểm tra của mỗi sản phẩm cho ra một kết quả gồm:

| Thành phần | Ý nghĩa |
|---|---|
| Mã mục | Mã cố định của mục kiểm tra ([mục 4](#4-các-mục-kiểm-tra)). **Không bao giờ đổi mã**: mã gắn kết quả cũ và các lần duyệt đã ghi |
| Trạng thái | Một trong sáu trạng thái ([mục 3](#3-sáu-trạng-thái)) |
| Lý do (`reason`) | Câu giải thích tiếng Anh cho người duyệt; có thể trống khi `PASS` |
| Giá trị trên web | Giá trị đang có trên web mà mục này xét (giá, tiêu đề, `Cover: … · Inside: …`). Với nhóm tên chỉ hiện ở `name_pattern` và `name_odoo`; với nhóm mô tả chỉ hiện ở `desc_cover_inside` |
| Quy tắc áp dụng | Mô tả ngắn quy tắc đã dùng, ví dụ `Peer mode · Lovepop Card · non-license = $13` |
| Căn cứ | Các bước đã dùng để kết luận (cấu hình, cách xác định cỡ pack, nhóm cùng loại…) |
| Chi tiết | Dữ liệu bổ sung để hiển thị (phân bố giá của nhóm, khác biệt ký tự…) |

Giá tiền hiển thị: `$19`, `$19.50`, `$1,234`; không có giá hiện `–`. Hai giá được coi là bằng nhau khi bằng nhau sau khi
làm tròn đến cent.

## 3. Sáu trạng thái

Xếp từ nặng đến nhẹ. Trạng thái chung của sản phẩm là trạng thái nặng nhất trong các mục của nó (không có mục nào thì
`SKIPPED`).

| Thứ tự | Trạng thái | Nhãn trên giao diện | Ý nghĩa với người dùng |
|---|---|---|---|
| 1 | `FAIL` | Lỗi | Vi phạm một quy tắc rõ ràng (giá sai, tên sai mẫu, trùng tên…). Cần sửa |
| 2 | `MANUAL` | Kiểm thủ công | Máy không kết luận được hoặc có dấu hiệu bất thường (không có trong Odoo, nhiều variant, không có giá phổ biến duy nhất…). Người phải xem |
| 3 | `NO_REFERENCE` | Thiếu tham chiếu | Chưa có quy tắc hay giá chuẩn cho trường hợp này. Cần bổ sung vào quy tắc (hồ sơ loại sản phẩm hoặc tham số chung) |
| 4 | `PENDING` | Chờ xử lý | Chưa có kết quả hoặc kết quả đã cũ, cần chạy lại |
| 5 | `PASS` | Đạt | Đúng quy tắc |
| 6 | `SKIPPED` | Bỏ qua | Không áp dụng: cấu hình không audit, đang Flash Sale, sản phẩm không có trong Odoo (với mục cần Odoo), mục không dùng cho loại sản phẩm này |

"Có vấn đề" = `FAIL`, `MANUAL` hoặc `NO_REFERENCE`.

**`PENDING` không do bộ kiểm tra tạo ra.** Nó hiện khi:

1. Sản phẩm chưa được kiểm tra mục đó: `Not checked yet – rescan the collection`.
2. Sản phẩm chưa từng được chấm ảnh: `Not checked yet – ask Claude Code: /check-images <collection>`.
3. Đã chấm ảnh nhưng ảnh, tiêu đề, mô tả, Cover/Inside hoặc cấu hình Odoo đã đổi từ đó:
   `Images or text changed since the image check on <ngày> (was <trạng thái cũ>) – ask Claude Code: …`.

`PENDING` nặng hơn `PASS`, nên sản phẩm đạt mọi mục nhưng chưa chấm ảnh có trạng thái chung `PENDING`.

Ngoài trạng thái tự động, người duyệt ghi nhận một giá trị duyệt cho từng mục: `OK`, `NEEDS_FIX`, `FIXED` (trống = chưa
duyệt). Đây là quyết định của người, độc lập với trạng thái tự động ([05](05-ket-qua-review-va-done.md)).

## 4. Các mục kiểm tra

17 mục tự động cộng 2 mục chỉ để hiển thị. Cột "Mã" là mã cố định của mục kiểm tra. Mỗi mục do một hay nhiều quy tắc cho kết quả; mã quy tắc (ví dụ `NAME-N6`) nằm trong tiêu đề mục tương ứng ở 02–05 ([06, mục 3](06-mo-rong-quy-tac.md#3-mã-quy-tắc)).

| Mã | Tên hiển thị | Nhóm | Mô tả ở |
|---|---|---|---|
| `price` | Price | giá | [02](02-kiem-tra-gia.md) |
| `price_signals` | Price – signals | giá | [02](02-kiem-tra-gia.md) |
| `odoo_msrp` | Odoo original price | giá | [02](02-kiem-tra-gia.md) |
| `odoo_retail` | Odoo selling price | giá | [02](02-kiem-tra-gia.md) |
| `odoo_compare_at` | Odoo compare-at | giá | [02](02-kiem-tra-gia.md) |
| `name_pattern` (N1) | Name – pattern | tên | [03](03-kiem-tra-ten.md) |
| `name_pack_hyphen` (N2) | Name – #-Pack | tên | [03](03-kiem-tra-ten.md) |
| `name_trademark` (N3) | Name – ™/® | tên | [03](03-kiem-tra-ten.md) |
| `name_format` (N4) | Name – formatting | tên | [03](03-kiem-tra-ten.md) |
| `name_spelling` (N5) | Name – spelling | tên | [03](03-kiem-tra-ten.md) |
| `name_recipient` (N6) | Name – recipient | tên | [03](03-kiem-tra-ten.md) |
| `name_license` (N7) | Name – license | tên | [03](03-kiem-tra-ten.md) |
| `name_duplicate` (N8) | Name – duplicate | tên | [03](03-kiem-tra-ten.md) |
| `name_odoo` (N9) | Name – vs Odoo | tên | [03](03-kiem-tra-ten.md) |
| `desc_present` (D1) | Description – present | mô tả | [04](04-kiem-tra-mo-ta-va-hinh-anh.md) |
| `desc_cover_inside` (D2) | Description – Cover/Inside | mô tả | [04](04-kiem-tra-mo-ta-va-hinh-anh.md) |
| `desc_spelling` (D3) | Description – spelling | mô tả | [04](04-kiem-tra-mo-ta-va-hinh-anh.md) |
| `image_desc` | Image vs description | ảnh | [04](04-kiem-tra-mo-ta-va-hinh-anh.md) |
| `season_gap` | Seasonal collection | mùa vụ | [05](05-ket-qua-review-va-done.md) |

- `image_desc` do Claude Code chấm riêng, không do bộ kiểm tra tự động. Cấu hình không audit thì `SKIPPED`
  (`Skipped – configuration '<cấu hình>' is not audited`).
- `season_gap` chỉ hiện trên trang mùa vụ, cho sản phẩm Part B, luôn `MANUAL` với `Not yet in any <mùa> collection`. Cách nhận biết collection của một dịp (Part A) và Part B: [05, mục 8 và 9](05-ket-qua-review-va-done.md#8-dòng-season_gap-part-b-season-gap).

## 5. Khi nào kiểm tra chạy

- Kiểm tra chạy khi **quét một bộ sưu tập**, khi **kiểm tra lại** một bộ sưu tập đã quét, và khi **làm mới mùa vụ**.
  Mỗi lần, sản phẩm được chấm theo thứ tự nhóm: giá, rồi tên, rồi mô tả. Kết quả mới của nhóm thay hoàn toàn kết quả cũ.
- Cập nhật file Odoo hoặc làm mới danh sách sản phẩm trên web **không tự chấm lại**; kết quả chỉ đổi ở lần kiểm tra kế tiếp.
- Mỗi lần kiểm tra dùng quy tắc hiện hành trong cơ sở dữ liệu của app: đổi quy tắc rồi kiểm tra lại là có hiệu lực. Nếu
  quy tắc có lỗi chặn thì việc kiểm tra **bị từ chối** để không chấm theo quy tắc cũ hoặc thiếu ([01, mục 6.2](01-du-lieu-dau-vao.md#62-khi-quy-tắc-sai)).
  Quy tắc nằm ở đâu, ai đổi và đổi thế nào: [06](06-mo-rong-quy-tac.md).
- Trước khi kiểm tra, nếu có file Odoo mới hơn thì được nạp. Quét, kiểm tra lại và làm mới mùa vụ: nếu thiếu file Odoo,
  thiếu cột hoặc file hỏng thì dừng với `ODOO PROBLEM: …`. Làm mới danh sách toàn bộ sản phẩm và chuẩn bị lô ảnh không
  dừng vì lỗi Odoo: chỉ báo `ODOO PROBLEM: …` và dùng dữ liệu Odoo đã nạp trước đó.
- Kiểm tra lại chỉ dùng được cho bộ sưu tập đã quét; chưa quét thì báo `Collection '<handle>' has not been scanned yet. Run: scan -c <handle>`.
- Sản phẩm đã đánh dấu Done **không bị chấm lại** và giữ kết quả cũ. Nếu nội dung của nó đổi (web hoặc Odoo), Done tự
  được mở lại và sản phẩm được chấm lại ([05](05-ket-qua-review-va-done.md)).

## 6. Thuật ngữ

| Tiếng Việt | Ghi chú |
|---|---|
| mục kiểm tra | 17 mục tự động, thêm `image_desc` và `season_gap` |
| nhóm kiểm tra | giá, tên, mô tả (thêm ảnh, mùa vụ chỉ để hiển thị) |
| trạng thái | `PASS`, `FAIL`, `MANUAL`, `NO_REFERENCE`, `SKIPPED`, `PENDING` |
| cấu hình sản phẩm | Product Configuration trong Odoo (`x_taxonomy_product_line`); mọi quy tắc giá và tên theo nó |
| SKU cũ / SKU mới | phần số của SKU ≤ ngưỡng `old_sku_max` (hiện 5000) là cũ |
| nhóm cùng loại | các SKU cùng cấu hình, cỡ pack, loại bản quyền; so giá với giá phổ biến nhất của nhóm |
| bản quyền | hàng có tên bản quyền thật ở `license_name` trong Odoo |
| quy tắc | giá chuẩn, mẫu tên, ngưỡng, danh sách từ…; nằm trong cơ sở dữ liệu của app, mọi thay đổi có lịch sử ([01, mục 6](01-du-lieu-dau-vao.md#6-quy-tắc-trong-cơ-sở-dữ-liệu)) |
| hồ sơ loại sản phẩm | mọi quy tắc của một cấu hình sản phẩm: cách tính và giá, mẫu tên, yêu cầu Cover/Inside, có audit hay không |
| tham số chung | giá trị dùng chung cho mọi loại sản phẩm (8 nhóm: ngưỡng, từ khóa tiêu đề, đặt tên, chính tả, người nhận, cột Odoo, mùa vụ, bubble nhập tay) |
| danh mục quy tắc, mã quy tắc | danh sách các quy tắc chấm do lập trình viên giữ cùng chương trình; mỗi quy tắc một mã cố định như `PRICE-ODOO-MSRP`, một câu mục đích và các kết quả có thể ra |
| lần quét | đọc một bộ sưu tập từ web rồi kiểm tra |
| duyệt | người ghi `OK` / `NEEDS_FIX` / `FIXED` kèm ghi chú cho một mục |
| đánh dấu Done | người xác nhận sản phẩm đã xong, theo SKU (không có SKU thì theo handle) |
| danh sách toàn bộ sản phẩm | mọi sản phẩm đang bán trên web; xem [01, mục 7](01-du-lieu-dau-vao.md#7-danh-sách-toàn-bộ-sản-phẩm-đang-bán) |
| trang sản phẩm (PDP) | trang `/products/<handle>` |
| Flash Sale | đợt giảm giá có huy hiệu trên trang sản phẩm; không có quy tắc giá |
| khoảng trống mùa vụ | sản phẩm Odoo thuộc một dịp nhưng không nằm trong bộ sưu tập nào của dịp đó |

## 7. Các file của đặc tả

| File | Nội dung |
|---|---|
| [README.md](README.md) | Tổng quan, kết quả, trạng thái, các mục kiểm tra, khi nào chạy (file này) |
| [01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md) | Dữ liệu từ web và Odoo, giá trị Odoo mới, ghép theo SKU, không audit, quy tắc trong cơ sở dữ liệu, danh sách toàn bộ sản phẩm |
| [02-kiem-tra-gia.md](02-kiem-tra-gia.md) | Năm mục kiểm tra giá |
| [03-kiem-tra-ten.md](03-kiem-tra-ten.md) | Chín mục kiểm tra tên |
| [04-kiem-tra-mo-ta-va-hinh-anh.md](04-kiem-tra-mo-ta-va-hinh-anh.md) | Ba mục mô tả và kiểm tra ảnh |
| [05-ket-qua-review-va-done.md](05-ket-qua-review-va-done.md) | Lưu kết quả, trạng thái chung, duyệt, Done, mùa vụ (Part A và Part B), xuất Excel |
| [06-mo-rong-quy-tac.md](06-mo-rong-quy-tac.md) | Chuẩn quy tắc chung: quy tắc nằm ở đâu, mã quy tắc, hồ sơ loại sản phẩm, tham số chung, thêm/sửa/xoá hôm nay và sau này, kiểm tra khi nạp, đặc tả mục kiểm tra mới |

Liên kết tới các trang Quy tắc của app sẽ được thêm khi các trang đó ra mắt.

Tài liệu nghiệp vụ gốc (viết từ thời tool Python: quy tắc giá, tên, mô tả, kiểm tra ảnh, mùa vụ) nằm trong thư mục tài liệu của dự án.
