# 01. Dữ liệu đầu vào

Tài liệu này nêu app dùng dữ liệu nào để đánh giá sản phẩm: dữ liệu từ web lovepop.com, file xuất Odoo, cách ghép hai bên
theo SKU, những sản phẩm không được audit, các file quy tắc và danh sách toàn bộ sản phẩm đang bán. Tổng quan ở
[README](README.md).

## Mục lục

1. [Ba nguồn dữ liệu](#1-ba-nguồn-dữ-liệu)
2. [Dữ liệu từ web](#2-dữ-liệu-từ-web)
3. [Dữ liệu từ Odoo](#3-dữ-liệu-từ-odoo)
4. [Ghép web với Odoo theo SKU](#4-ghép-web-với-odoo-theo-sku)
5. [Sản phẩm không được audit](#5-sản-phẩm-không-được-audit)
6. [File quy tắc](#6-file-quy-tắc)
7. [Danh sách toàn bộ sản phẩm đang bán](#7-danh-sách-toàn-bộ-sản-phẩm-đang-bán)
8. [Câu hỏi mở cho nghiệp vụ](#8-câu-hỏi-mở-cho-nghiệp-vụ)

## 1. Ba nguồn dữ liệu

| Nguồn | Chứa gì | Cập nhật khi nào |
|---|---|---|
| Web lovepop.com | tên, giá, mô tả, ảnh, Flash Sale của từng sản phẩm; danh sách bộ sưu tập | khi quét một bộ sưu tập, khi làm mới catalog |
| File xuất Odoo (`.xlsx`) | loại sản phẩm, giá chuẩn, bản quyền, dịp, người nhận, thành phần bundle | khi có file Odoo mới |
| File quy tắc (YAML) | giá chuẩn, mẫu tên, ngưỡng, danh sách từ cho phép | khi người phụ trách sửa file |

App chỉ **đọc** web, không ghi gì lên web. Mọi thời điểm ghi nhận (lần quét, lần nạp Odoo…) là giờ địa phương của máy chạy
app.

## 2. Dữ liệu từ web

### 2.1 Đọc những gì

| Dữ liệu | Dùng để |
|---|---|
| Danh sách bộ sưu tập của site | chọn bộ sưu tập để quét |
| Danh sách toàn bộ sản phẩm | so giá với nhóm cùng loại, phát hiện trùng tên ([mục 7](#7-danh-sách-toàn-bộ-sản-phẩm-đang-bán)) |
| Sản phẩm của một bộ sưu tập | quyết định sản phẩm nào được chấm |
| Trang sản phẩm (PDP) | Flash Sale, thông tin metafield `license_property` |
| Trang chủ | biết bộ sưu tập nào đang được site giới thiệu (chỉ các bộ sưu tập này được duyệt, Vi 2026-11-20) |

**Sản phẩm của một bộ sưu tập** là danh sách khách thấy trên trang bộ sưu tập (lưới sản phẩm theo đúng thứ tự trên trang),
cộng thêm các sản phẩm có trong bộ sưu tập Shopify mà không hiện trên lưới. Không đọc được lưới thì dùng danh sách Shopify.
Mỗi sản phẩm được ghi nhận nguồn: có ở cả hai, chỉ trên lưới, hoặc chỉ trong bộ sưu tập Shopify (hai trường hợp sau được
báo là lệch). Bộ sưu tập có thể **quét offline** khi lovepop.com đang chặn: danh sách lấy từ lưới, dữ liệu sản phẩm lấy
từ danh sách toàn bộ sản phẩm đã có, không gửi request nào tới lovepop.com; sản phẩm trên lưới mà chưa có trong danh sách
bị bỏ và báo `<handle>: on the live grid but not in the local catalog index`; huy hiệu Flash Sale không được đọc lại.

### 2.2 Trường dữ liệu của một sản phẩm và cách xác định

Mỗi sản phẩm có thể có nhiều variant; **chỉ variant đầu tiên** được dùng cho SKU và giá.

| Trường | Cách xác định | Dùng ở |
|---|---|---|
| SKU | SKU của variant đầu, bỏ khoảng trắng hai đầu; rỗng nghĩa là không có SKU | ghép Odoo; tuổi SKU |
| Tiêu đề | tiêu đề trên web | mọi mục tên; giá (tên bản quyền kèm ™/®, từ khóa biến thể, cỡ pack) |
| Giá bán trên web | giá variant đầu; **bằng 0 hoặc trống nghĩa là không có giá** | mục giá, so nhóm cùng loại |
| Giá gạch ngang (compare-at) | như trên; trống khi không giảm giá | `odoo_compare_at` |
| Số variant | số variant của sản phẩm | `price`: nhiều hơn 1 là `MANUAL` `Unexpected multiple variants` |
| Mô tả | nội dung mô tả bỏ định dạng, mỗi đoạn một dòng, bỏ dòng trống | giá (câu về Plushpop tháo rời, từ khóa Light-Up / Music and Lights), D1, D2, D3 |
| `Cover` / `Inside` | phần sau dấu `:` của dòng **đầu tiên** bắt đầu bằng `Cover:` / `Inside:` (không phân biệt hoa thường); không có dòng đó là thiếu. Dòng có nhãn mà nội dung trống cũng tính là thiếu | D2 |
| Ảnh | danh sách ảnh của sản phẩm | kiểm tra ảnh |
| Metafield `license_property` | khai báo bản quyền trên trang sản phẩm | `price_signals` |
| Flash Sale | xem 2.3 | các mục giá |

Giá lấy ở dạng thập phân; chỉ giá lớn hơn 0 được tính. Một sản phẩm trên web có định dạng dữ liệu lạ bị bỏ qua và báo,
không làm hỏng cả lần quét.

### 2.3 Flash Sale

Sản phẩm **đang Flash Sale** khi trang sản phẩm hiện huy hiệu Flash Sale ở khu vực sản phẩm chính (huy hiệu của sản phẩm
gợi ý bên dưới không tính). Tag "Q4 Seasonal Flash Sale" không đáng tin (có sản phẩm gắn tag mà không có huy hiệu và
ngược lại), nên không dùng. Giá Flash Sale không có quy tắc (Vi, 2026-11-12) và không có trong Odoo.

Flash Sale có ba trạng thái:

| Trạng thái | Nghĩa | Hệ quả |
|---|---|---|
| Có | đã đọc trang sản phẩm và thấy huy hiệu | cả 5 mục giá `SKIPPED` với `Flash Sale – price not checked`; sản phẩm không được tính vào nhóm cùng loại. Thứ tự ưu tiên: "không audit" trước, rồi Flash Sale, rồi "không có trong Odoo" |
| Không | đã đọc trang sản phẩm, không có huy hiệu | kiểm tra giá bình thường |
| Chưa biết | chưa đọc trang sản phẩm | nếu giá trên web khác `retail_price` của Odoo, các mục `price`, `odoo_retail`, `odoo_compare_at` đang `FAIL` hoặc `MANUAL` được chuyển thành `MANUAL` và `reason` nối thêm ` (Flash Sale status unknown – PDP page not fetched)`. Giá khớp Odoo thì giữ nguyên |

"Chưa biết" chỉ xảy ra với sản phẩm chưa từng được đọc trang sản phẩm: sản phẩm mới chỉ có trong danh sách toàn bộ sản
phẩm, hoặc lần quét chọn bỏ qua trang sản phẩm. Lần quét offline và lần đọc trang bị lỗi không làm mất giá trị đã đọc
trước đó: sản phẩm từng được đọc thì giữ nguyên "Có" hoặc "Không". Khi làm mới mùa vụ, trang sản phẩm chỉ được mở cho
sản phẩm còn "chưa biết" mà có ít nhất một trong năm mục giá đang `FAIL` hoặc `MANUAL` (kể cả `price_signals` hoặc
`odoo_msrp`, những mục không bị đổi theo Flash Sale), để tránh bị chặn.

Trạng thái "chưa biết" khác "Không". Khi một sản phẩm chuyển từ "chưa biết" sang "Không" (đã đọc trang, không có huy
hiệu), việc đó được coi là thay đổi với sản phẩm đã đánh dấu Done ([05, mục 5](05-ket-qua-review-va-done.md#5-khi-nào-sản-phẩm-done-tự-động-được-mở-lại)).

### 2.4 Giới hạn khi đọc web

App đọc web một cách lịch sự để không bị Cloudflare chặn (đã bị chặn nhiều lần trong quá trình phát triển):

| Hạng mục | Giá trị |
|---|---|
| Tốc độ | tối đa 2 request mỗi giây; các trang danh sách cách nhau ít nhất 1,5 giây |
| Nhận diện | `LovepopPDPAudit/0.1 (internal merchandising audit; read-only)` |
| Gặp HTTP 429 (quá nhiều request) | chậm lại (2 giây giữa các request), chờ theo `Retry-After` (từ 15 đến 60 giây), thử lại **một** lần; vẫn bị chặn thì dừng hẳn, phần đã đọc được giữ |
| Thông báo khi dừng | `lovepop.com is limiting our requests (HTTP 429, too many requests). The job stopped; what was already read is saved. Wait at least 30 minutes before trying again: every try during the block makes it last longer.` Khi dừng ngay ở lần chặn đầu, câu còn kèm `(last page tried: <đường dẫn trang>)` ở cuối; các lần gọi sau đó trong cùng việc dùng câu không có đoạn này |
| Lỗi tạm thời (5xx, lỗi mạng) | thử tối đa 5 lần gọi tổng cộng (1 lần đầu và 4 lần thử lại), chờ tăng dần 2, 4, 8, 16 giây; vẫn lỗi thì báo `Giving up on <địa chỉ> after 5 attempts (<lỗi>)` |
| Dùng lại dữ liệu đã đọc | trang sản phẩm trong 2 giờ, trang bộ sưu tập trong 1 giờ |

## 3. Dữ liệu từ Odoo

### 3.1 Dùng file nào

Odoo được cung cấp dưới dạng file xuất `product.template` (`.xlsx`), bằng hai cách: **tải lên** ở trang Sources, hoặc **thả
file** vào thư mục `odoo` của dữ liệu. Khi cả hai cùng có, file được dùng là:

1. Chỉ có một cách thì dùng file đó.
2. Có cả hai: file thả tay thắng khi nó **mới hơn hẳn** (theo thời gian file) file tải lên; bằng nhau hoặc cũ hơn thì file
   tải lên thắng (vì đã được kiểm tra khi tải lên). File thả tay từng làm hệ thống chết khi nạp thì không được chọn.
3. Không có file nào: tiếp tục dùng dữ liệu Odoo đã nạp trước đó; nếu chưa từng nạp thì lỗi
   `No Odoo export (.xlsx) found: upload one on the Sources page (or put it in <thư mục>)`.

File chỉ được nạp lại khi tên hoặc ngày của nó khác lần nạp trước (hoặc khi yêu cầu nạp lại). Mỗi lần nạp **thay toàn bộ**
dữ liệu Odoo cũ: SKU không còn trong file mới thì biến mất. Một file làm hệ thống chết giữa chừng sẽ bị từ chối cho đến khi
có file mới hơn hoặc yêu cầu nạp lại bằng tay.

File tải lên được kiểm tra trước, bị từ chối khi: không phải `.xlsx` hợp lệ hoặc quá lớn (quá 100 MB, hoặc quá 200 MB sau
khi giải nén, hoặc quá 1000 phần); thiếu cột đã ánh xạ; không có sản phẩm nào có SKU (`The export has no product with a SKU.`);
không có sản phẩm nào Active trên Online Store (`No product is Active on the Online Store: wrong export or wrong columns.`).
Thiếu cột: `Odoo export is missing mapped column(s): <cột> (for <khóa>), … File: <tên>. Check config/odoo_columns.yaml.`

### 3.2 Cách đọc file

Đọc sheet đầu tiên; dòng đầu là tiêu đề. Mọi cột trong `config/odoo_columns.yaml` đều bắt buộc có trong file.

- Dòng có `id` không rỗng là một sản phẩm mới. Dòng có `id` rỗng là **dòng nối tiếp**: thêm một thành phần bundle (SKU và
  số lượng) cho sản phẩm ngay phía trên.
- Sản phẩm không có SKU bị bỏ (cảnh báo `Product without SKU skipped: id=<id>`).
- SKU trùng: **giữ dòng đầu** (cảnh báo `Duplicate SKU <sku>: kept the first row`).
- Ô chữ bỏ khoảng trắng hai đầu, ô trống là không có giá trị; ngày giữ dạng ngày.

### 3.3 Các trường Odoo và cách dùng

Tên cột Odoo ánh xạ ở `config/odoo_columns.yaml`. Bảng dưới là trường theo nghĩa nghiệp vụ.

| Trường | Cột Odoo | Ý nghĩa | Dùng ở |
|---|---|---|---|
| `sku` | `default_code` | khóa ghép với web | mọi nơi |
| `product_configuration` | `x_taxonomy_product_line` | **loại sản phẩm (Product Configuration)**: khóa của mọi quy tắc giá và tên | giá, tên, mô tả, ảnh, danh sách không audit |
| `product_type` | `lpus_product_type_id` | mịn hơn cấu hình (`Removable Plushpop Card`, `Metal Ornament Card`, `Ornament`, `Light-Up Pop-Up Card`…) | giá (biến thể) |
| `shopify_status` | `x_shopify_status` | `Active` / `Draft` / `Archived` | mùa vụ, tên bản quyền |
| `sales_channels` | `x_shopify_sales_channel` | danh sách kênh bán, phải chứa `Online Store` | mùa vụ |
| `front_end_name` | `x_front_end_name_edit` | tiêu đề trong Odoo (hàng ngừng bán có thể kết thúc ` - EOL`; đuôi này không bị bỏ khi so tên, xem [03, mục 11](03-kiem-tra-ten.md#11-n9-name_odoo)) | N9 `name_odoo`; giá (thành phần bundle) |
| `retail_price` | `retail_price` | giá bán | `odoo_retail`, nhóm cùng loại, kiểm tra Flash Sale |
| `compare_at_price` | `x_compare_at_price` | giá gạch ngang (trống khi không giảm) | `odoo_compare_at` |
| `original_msrp` | `x_original_msrp_price` | giá gốc | `odoo_msrp` |
| `occasion` | `x_taxonomy_occasion` | dịp (`Birthday`, `Christmas`, `Not Applicable`, `Not Set`…) | giá (dịp), mùa vụ |
| `recipient` | `x_taxonomy_recipient` | người nhận (`Any mom`, `Daughter`, `Anyone`, `Not Set`…) | N6 |
| `unit_count` | `lp_unit_sku` | số đơn vị: cỡ pack (sentiment set = 2) | giá (cỡ pack) |
| `license_name` | `x_taxonomy_license` | **nguồn duy nhất** quyết định hàng bản quyền và tên bản quyền (Vi, 2026-11-12) | giá, N7 |
| `license_brand` | `lp_licensed_brand_id` | thương hiệu (Disney, Star Wars, Warner Bros…) | N7 |
| thành phần bundle | `virtual_bundle_ids/x_default_code`, `…/x_product_uom_qty` | SKU và số lượng thành phần | giá (bundle, vòng hoa, nesting) |
| `is_licensed` | `lp_licensed_product` | **không dùng cho giá**: cũng được tick cho đối tác chia royalty (ví dụ mọi Plushpop) | không dùng |

Các cột còn lại trong file ánh xạ (`id`, `lpus_category_id`, `x_shopify_sync`, `x_launch_date`, `x_shopify_description_html`,
`x_shopify_tags`, `x_licensed_property`, `x_license_characters`) được đọc nhưng chưa dùng cho kiểm tra nào.

### 3.4 Giá trị "chưa đặt"

Trong các trường chữ của Odoo, các giá trị sau nghĩa là **chưa đặt**: trống, `Not Applicable`, `Not Set`, `False`, `None`,
`-`. Hệ quả chính:

| Khái niệm | Quy tắc |
|---|---|
| Hàng bản quyền | `license_name` có tên thật (không thuộc các giá trị chưa đặt, sau khi bỏ khoảng trắng). Còn lại là không bản quyền |
| Active trên Online Store | `shopify_status` là `Active` **và** `sales_channels` có chứa `Online Store` |
| Active (đứng một mình) | chỉ `shopify_status` là `Active`, không xét kênh bán. Dùng cho danh sách tên bản quyền (N5, N7, `price_signals`) và tên dịp của Nesting Card. Chỉ Part B của mùa vụ mới dùng cả hai điều kiện ("Active trên Online Store") |

## 4. Ghép web với Odoo theo SKU

Khóa ghép là **SKU**, so khớp từng ký tự (không đổi hoa thường, không bỏ khoảng trắng giữa).

| Trường hợp | Hành vi |
|---|---|
| Sản phẩm trên web không có SKU | không khớp Odoo; kết quả vẫn gắn với sản phẩm (theo handle). Duyệt và Done dùng SKU, không có SKU thì dùng handle |
| SKU không có trong file Odoo | không khớp Odoo, như trên |
| Hai sản phẩm web cùng một SKU | cùng khớp một bản ghi Odoo |
| Odoo có SKU trùng | chỉ giữ dòng đầu |
| Có trong Odoo nhưng không Active hoặc không có kênh Online Store | **vẫn được kiểm tra**; chỉ được liệt kê trong báo cáo lần quét (xem [mục 8](#8-câu-hỏi-mở-cho-nghiệp-vụ)) |

Khi sản phẩm **không có trong Odoo**, mỗi nhóm cho kết quả sau (phần không cần Odoo vẫn chạy):

| Nhóm | Kết quả |
|---|---|
| giá | `price` = `MANUAL` `Not in Odoo export – cannot check`; bốn mục còn lại `SKIPPED` `Not in Odoo export`. Nếu đang Flash Sale thì cả 5 mục `SKIPPED` vì Flash Sale |
| tên | `name_pattern` = `MANUAL` `Not in Odoo export – configuration unknown`; `name_recipient`, `name_license`, `name_odoo` = `SKIPPED` `Not in Odoo export`; N2, N3, N4, N5, N8 vẫn chạy |
| mô tả | `desc_cover_inside` = `SKIPPED` `Not in Odoo export – configuration unknown`; `desc_present`, `desc_spelling` vẫn chạy |

## 5. Sản phẩm không được audit

Sáu loại sản phẩm (Product Configuration) **không được audit**: `Subscription Pack`, `Service-Other`, `Service-SAS`,
`Unassigned`, `Other (Do Not Use)`, `Not Applicable`.

Điều kiện: sản phẩm **có** trong Odoo và loại sản phẩm thuộc danh sách. Sản phẩm không có trong Odoo thì không bao giờ
"không audit". Hệ quả:

| Nơi | Hành vi |
|---|---|
| Giá, tên | mọi mục `SKIPPED` với `Not audited: <loại sản phẩm>` (ưu tiên hơn Flash Sale) |
| Mô tả, ảnh | mọi mục `SKIPPED` với `Skipped – configuration '<loại sản phẩm>' is not audited` |
| So giá nhóm cùng loại, phát hiện trùng tên | sản phẩm không được tính |
| Khoảng trống mùa vụ | sản phẩm không được tính |

## 6. File quy tắc

Chín file chứa quy tắc và cấu hình. Chi tiết nghiệp vụ từng khóa ở các spec 02, 03, 04; ở đây là file nào chứa gì.

| File | Chứa | Dùng cho |
|---|---|---|
| `rules/retail_prices.yaml` (file quy tắc giá) | giá chuẩn theo loại sản phẩm; biến thể; từ khóa tiêu đề cho giá khác; giá được phép cao hơn quy tắc (`MANUAL`); trường hợp đặc biệt theo tiêu đề (`title_edge_cases`) | giá |
| `rules/bundle_prices.yaml` | giá pack theo loại, cỡ, bản quyền; giá thẻ kèm bouquet | giá |
| `rules/naming_rules.yaml` | mẫu tên cho từng loại sản phẩm; từ có ký hiệu ™/®; từ cho phép khi kiểm tra chính tả; từ được viết thường | tên (chính tả cũng dùng cho mô tả) |
| `rules/description_rules.yaml` | số từ tối thiểu của đoạn mô tả; loại sản phẩm không cần / cần `Cover`/`Inside` hoặc `Front`; từ cho phép khi kiểm tra chính tả | mô tả |
| `config/settings.yaml` | ngưỡng SKU cũ và ngưỡng vòng hoa mới | giá, mô tả |
| `config/recipient_aliases.yaml` | giá trị người nhận Odoo → các từ được chấp nhận sau `Sentiment Set for …` | N6 |
| `config/odoo_columns.yaml` | tên cột Odoo cho từng trường | đọc file Odoo |
| `config/seasons.yaml` | các dịp, nguồn ngày lễ, từ khóa nhận diện bộ sưu tập, thời gian dữ liệu được coi là cũ | mùa vụ |
| `config/collection_children.yaml` | danh sách bộ sưu tập con (bong bóng) nhập tay, chỉ dùng khi chưa đọc được trang cha | quét bộ sưu tập |

### 6.1 Các tham số và giá trị hiện tại

| Tham số | Giá trị hiện tại | Ý nghĩa |
|---|---|---|
| `old_sku_max` (`settings.yaml`) | 5000 | SKU cũ = phần số của SKU ≤ 5000 (Vi, 2026-11-12). Ngưỡng chỉ xấp xỉ: ≤ 5000 chắc chắn cũ; SKU khác có giá thấp hơn giá tham chiếu thì `MANUAL`, không `FAIL`. Nếu file không đặt, giá dùng 5000 còn mô tả coi như không có ngưỡng (không miễn SKU cũ) |
| `wreath_new_min` (`settings.yaml`) | 5000 | vòng hoa (SKU bắt đầu `CP`): số CP ≥ 5000 là vòng hoa mới, nhỏ hơn là cũ (Vi đổi từ 5500 sang 5000, 2026-11-27). Nếu file không đặt, dùng 5500 |
| `min_paragraph_words` (`description_rules.yaml`) | 12 | D1: đoạn mô tả sản phẩm cần ít nhất 12 từ |
| `cover_inside_exempt` | `Ornament Card`, `Nesting Card`, `Playpop Card`, `Moments Card`, `Lovepop Press Card` | không cần `Cover`/`Inside` (Vi, 2026-11-27) |
| `cover_inside_old_exempt` | `Lovepop Card` | SKU cũ (≤ `old_sku_max`) mô tả cover bằng văn xuôi, không báo; SKU mới thì báo |
| `front_required` | `Loooooong Card` | dùng một dòng `Front:` thay cho `Cover`/`Inside` |
| `title_edge_cases` | `OK Go` (`MANUAL`), `Gilded Gold` (`NO_REFERENCE`) | từ khóa trong tiêu đề biến sản phẩm thành trường hợp đặc biệt ở mọi loại sản phẩm; mỗi mục có `status` (`MANUAL` nếu không ghi) và `reason` |

### 6.2 Khi file quy tắc sai

- File phải đúng cú pháp và đúng cấu trúc. **Khóa lạ cũng là lỗi**, để gõ sai tên khóa không âm thầm thành "không có giá".
- Thông báo lỗi nêu file, vị trí khóa và lý do, ví dụ:
  `rules/retail_prices.yaml: configurations["Lovepop Card"].prices.license: Invalid input: expected number`; file không đọc
  được: `<file>: cannot read file (<mã lỗi>)`. Các lỗi hiện ở màn hình quy tắc.
- Khi có file lỗi, việc **kiểm tra bị từ chối** (quét bộ sưu tập, kiểm tra lại, làm mới mùa vụ):
  `The rule files have errors; fix them before running checks:` kèm các dòng lỗi. Làm mới catalog và nạp Odoo vẫn chạy.
- Sửa file quy tắc có hiệu lực ngay ở lần kiểm tra kế tiếp. App không chặn việc sửa file (xem [06, mục 1](06-mo-rong-quy-tac.md#1-đổi-dữ-liệu-quy-tắc-không-cần-lập-trình)).

## 7. Danh sách toàn bộ sản phẩm đang bán

Đây là danh sách mọi sản phẩm hiện đang bán trên web, đọc từ web mà không cần mở trang sản phẩm. Danh sách được cập nhật
khi **làm mới catalog**. Nếu lần làm mới nhận về danh sách rỗng hoặc thiếu danh sách sản phẩm thì coi là **thất bại**: không
ghi gì, danh sách cũ giữ nguyên (để không đánh dấu nhầm mọi sản phẩm là đã biến mất).

**Sản phẩm nào được tính:** sản phẩm được lần làm mới gần nhất, hoặc một lần quét sau đó, nhìn thấy trên web. Sản phẩm không
còn trong lần làm mới gần nhất, hoặc bị phát hiện đã gỡ (trang sản phẩm báo không tồn tại khi làm mới mùa vụ), thì không tính.

Danh sách dùng cho hai việc:

| Việc | Sản phẩm bị loại khỏi phép so sánh khi |
|---|---|
| So giá với **nhóm cùng loại** (`price`) | không có trong Odoo; không có giá; có nhiều hơn 1 variant; đang Flash Sale; thuộc loại không audit; giá trên web khác `retail_price` của Odoo (có thể là giá khuyến mãi); loại sản phẩm không dùng phương thức giá "mode" hoặc "pack" trong `retail_prices.yaml`; không xác định được nhóm |
| Phát hiện **trùng tên** (N8) | thuộc loại không audit (nếu có trong Odoo). Sản phẩm không có trong Odoo **vẫn được tính**; tên so sánh không phân biệt hoa thường và sau khi chuẩn hóa |

**Khi chưa có danh sách** (chưa từng làm mới catalog):

| Mục | Kết quả |
|---|---|
| `price` của sản phẩm chỉ so với nhóm cùng loại (cấu hình `mode`; bó hoa/bundle không rõ thành phần, `Bundle components unknown; …`) | `MANUAL`, `Catalog index missing – run 'refresh-catalog' to compare with peer prices` |
| `price` của gói/bundle chưa có giá cố định | `NO_REFERENCE`, `No fixed price on file for <…>; compared to peer mode: Catalog index missing – run 'refresh-catalog' to compare with peer prices` |
| `name_duplicate` | `MANUAL`, `Catalog index missing – run 'refresh-catalog'` |

Các mục giá dùng giá cố định không phụ thuộc danh sách này. Khi làm mới mùa vụ mà chưa có danh sách thì app tự làm mới
một lần; có rồi thì không tự làm mới (các trang danh sách là thứ lovepop.com giới hạn tốc độ trước tiên). Danh sách cũng
dùng để biết một SKU Odoo có đang trên web hay không khi tính khoảng trống mùa vụ. Sau khi làm mới catalog, cần kiểm tra
lại bộ sưu tập để kết quả so giá nhóm và trùng tên được tính lại.

## 8. Câu hỏi mở cho nghiệp vụ

1. Sản phẩm Odoo không Active hoặc không có kênh Online Store hiện **vẫn được kiểm tra**. Có nên bỏ qua chúng không?
2. Lấy dữ liệu Odoo trực tiếp qua API thay cho file xuất đã được Vi hoãn ("để từ từ tính sau"); chưa có kế hoạch.
