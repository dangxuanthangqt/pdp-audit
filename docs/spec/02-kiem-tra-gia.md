# 02 – Kiểm tra giá

Đặc tả nghiệp vụ của nhóm kiểm tra giá: ứng dụng so sánh giá của sản phẩm trên site với giá chuẩn như thế nào, trong điều kiện nào thì ra kết quả nào. Tài liệu chỉ mô tả quy tắc và kết quả; cách cài đặt do đội phát triển quyết định.

Tài liệu liên quan:

- [README.md](./README.md): tổng quan, mô hình kết quả kiểm tra, các trạng thái.
- [01-du-lieu-dau-vao.md](./01-du-lieu-dau-vao.md): dữ liệu đầu vào, quy tắc trong cơ sở dữ liệu, danh sách bỏ qua, danh mục sản phẩm.
- [03-kiem-tra-ten.md](./03-kiem-tra-ten.md), [04-kiem-tra-mo-ta-va-hinh-anh.md](./04-kiem-tra-mo-ta-va-hinh-anh.md): các nhóm kiểm tra khác.
- [05-ket-qua-review-va-done.md](./05-ket-qua-review-va-done.md): kết quả, review, Done.
- [06-mo-rong-quy-tac.md](./06-mo-rong-quy-tac.md): chuẩn quy tắc chung, hồ sơ loại sản phẩm, tham số chung, mã quy tắc.

Quy ước trình bày: khóa mục kiểm tra, trạng thái, tên cột Odoo, khóa trong hồ sơ loại sản phẩm hoặc tham số chung và các câu thông báo tiếng Anh được giữ nguyên trong dấu backtick, vì người dùng thấy đúng các câu này. Ví dụ dùng giá minh họa; giá thật nằm trong hồ sơ loại sản phẩm (cơ sở dữ liệu của app).

Mỗi quy tắc có một mã (ví dụ `PRICE-ODOO-MSRP`) ghi trong tiêu đề mục của nó; dòng "Mục đích:" trong mục đó là câu mục đích của danh mục quy tắc, chép nguyên văn ([06, mục 9](./06-mo-rong-quy-tac.md#9-đặc-tả-và-danh-mục-quy-tắc-phải-khớp-nhau)).

## Mục lục

1. [Năm mục kiểm tra và dữ liệu dùng](#1-năm-mục-kiểm-tra-và-dữ-liệu-dùng)
2. [Quy ước chung](#2-quy-ước-chung)
3. [Tiền kiểm](#3-tiền-kiểm)
4. [Mục `price`](#4-mục-price)
5. [Tuổi SKU và kết quả so sánh](#5-tuổi-sku-và-kết-quả-so-sánh)
6. [Các cách xác định giá chuẩn](#6-các-cách-xác-định-giá-chuẩn)
7. [So với nhóm cùng loại](#7-so-với-nhóm-cùng-loại-price-ref-peer-mode)
8. [Mục `price_signals`](#8-mục-price_signals-price-signals)
9. [Ba mục đối chiếu Odoo](#9-ba-mục-đối-chiếu-odoo)
10. [Hạ cấp khi chưa biết có Flash Sale](#10-hạ-cấp-khi-chưa-biết-có-flash-sale-pre-flash-unknown)
11. [Ví dụ minh họa](#11-ví-dụ-minh-họa)
12. [Tham số và nơi lưu](#12-tham-số-và-nơi-lưu)
13. [Quyết định nghiệp vụ và câu hỏi còn mở](#13-quyết-định-nghiệp-vụ-và-câu-hỏi-còn-mở)

---

## 1. Năm mục kiểm tra và dữ liệu dùng

| Khóa | Nhãn hiển thị | Kiểm tra gì |
|---|---|---|
| `price` | Price | Giá bán trên site so với giá chuẩn |
| `price_signals` | Price – signals | Các dấu hiệu phụ (bản quyền, nhựa tháo rời) có khớp Odoo không |
| `odoo_msrp` | Odoo original price | Giá gốc trong Odoo so với giá chuẩn |
| `odoo_retail` | Odoo selling price | Giá bán trên site so với giá bán trong Odoo |
| `odoo_compare_at` | Odoo compare-at | Giá gạch ngang trên site so với giá gạch ngang trong Odoo |

Năm mục luôn xuất hiện đủ, theo thứ tự trên, cho mỗi sản phẩm.

**Giá được so sánh luôn là giá bán** (giá khách thực trả trên PDP), không phải giá gạch ngang. Giá chuẩn trong hồ sơ loại sản phẩm cũng là giá bán thông thường (Vi xác nhận).

Dữ liệu dùng:

| Nguồn | Dữ liệu |
|---|---|
| Site (PDP) | giá bán, giá gạch ngang, tiêu đề, mô tả, số biến thể, huy hiệu Flash Sale (có / không / chưa biết vì chưa tải trang PDP), trường `license_property` |
| Odoo | cấu hình sản phẩm (`x_taxonomy_product_line`), bản quyền (`x_taxonomy_license`), `retail_price`, giá gốc (`x_original_msrp_price`), giá gạch ngang (`x_compare_at_price`), số đơn vị (`lp_unit_sku`), loại sản phẩm, các SKU thành phần của bộ/gói, dịp (`x_taxonomy_occasion`), tên hiển thị của thành phần |
| Quy tắc (cơ sở dữ liệu) | phần giá của hồ sơ loại sản phẩm; tham số chung `thresholds` và `title-keywords` (mục 12) |
| Danh mục sản phẩm | giá của các sản phẩm cùng loại trên site, dùng cho so sánh theo nhóm (mục 7) |

---

## 2. Quy ước chung

**Bản quyền.** Sản phẩm có bản quyền khi trường Odoo `x_taxonomy_license` có tên bản quyền thật. Các giá trị `Not Applicable`, `Not Set`, `False`, `None`, `-` hoặc để trống nghĩa là không có bản quyền (Vi, 2026-11-12). Không dùng `lp_licensed_product` và `lp_licensed_brand_id`, vì các trường đó cũng được đánh dấu cho sản phẩm trả tiền bản quyền hợp tác (ví dụ mọi Plushpop). Bộ, gói, set kèm sentiment dùng bản quyền của chính sản phẩm cha.

**Làm tròn và hiển thị.**
- Hai giá được coi là bằng nhau khi giống nhau sau khi làm tròn tới cent (2 số lẻ). Nếu một bên không có giá thì không bao giờ bằng nhau.
- Hiển thị: giá nguyên đô không có số lẻ (`$19`), giá lẻ luôn 2 số lẻ (`$19.50`), từ 1000 trở lên có dấu phẩy (`$1,234`), không có giá hiển thị `–`.

**Giá hợp lệ trong Odoo.** Giá Odoo chỉ được tính khi là số lớn hơn 0. Rỗng, 0, âm hoặc không phải số đều coi là "thiếu giá".

**Giá hiển thị của site** (giá trị trên web của mục `price`): `$19`, hoặc `$19 (compare-at $24)` khi site có giá gạch ngang.

**Trạng thái** (chi tiết ở README): `PASS`, `FAIL`, `MANUAL` (cần người kiểm), `NO_REFERENCE` (chưa có giá chuẩn, cần Vi cung cấp), `SKIPPED` (không kiểm).

**Mỗi kết quả giá** có: trạng thái, `reason` (câu giải thích), quy tắc áp dụng (quy tắc đã dùng, ví dụ `Plushpop Card · removable · non-license = $24`) và căn cứ (các dấu hiệu quyết định kiểu con, cỡ, tuổi SKU...). Dòng đầu của căn cứ luôn là `License: <tên hoặc none> (Odoo x_taxonomy_license)`.

---

## 3. Tiền kiểm

Kiểm theo đúng thứ tự dưới đây; bước nào khớp thì dừng, không xét bước sau. Ở ba bước đầu, cả 5 mục nhận kết quả như bảng.

| # | Điều kiện | `price` | Bốn mục còn lại |
|---|---|---|---|
| 1 | Cấu hình sản phẩm thuộc danh sách bỏ qua | `SKIPPED`, `Not audited: <cấu hình>` | `SKIPPED`, cùng câu |
| 2 | PDP có huy hiệu Flash Sale | `SKIPPED`, `Flash Sale – price not checked` | `SKIPPED`, cùng câu |
| 3 | Sản phẩm không có trong file Odoo | `MANUAL`, `Not in Odoo export – cannot check` | `SKIPPED`, `Not in Odoo export` |
| 4 | Còn lại | Kiểm giá (mục 4 đến 7) | Mục 8, 9 |

- Danh sách bỏ qua: `Subscription Pack`, `Service-Other`, `Service-SAS`, `Unassigned`, `Other (Do Not Use)`, `Not Applicable` (xem [01-du-lieu-dau-vao.md](./01-du-lieu-dau-vao.md)).
- Flash Sale: giá khuyến mãi không có quy tắc (Vi, 2026-11-12) nên bỏ qua mọi mục giá, cả đối chiếu Odoo. Sản phẩm Flash Sale cũng không được tính vào nhóm cùng loại (mục 7).
- Thứ tự quan trọng: sản phẩm Flash Sale mà không có trong Odoo nhận kết quả của bước 2.
- Huy hiệu Flash Sale chỉ biết được khi đã tải trang PDP. Khi chưa tải, tình trạng là "chưa biết" và đi tiếp sang bước 4; xem mục 10.

Ba bước đầu cũng áp dụng cho nhóm tên và mô tả; ba quy tắc dưới nêu đủ mọi mục chúng chạm tới.

### 3.1 Loại sản phẩm không audit (PRE-NOT-AUDITED)

Mục đích: Cấu hình sản phẩm trong Odoo nằm trong danh sách không audit thì mọi mục giá, tên, mô tả đều được bỏ qua.

| Mục | Trạng thái | `reason` |
|---|---|---|
| 5 mục giá, 9 mục tên | `SKIPPED` | `Not audited: <cấu hình>` |
| 3 mục mô tả | `SKIPPED` | `Skipped – configuration '<cấu hình>' is not audited` |

Danh sách không audit: [01, mục 5](./01-du-lieu-dau-vao.md#5-sản-phẩm-không-được-audit). Bước này đứng trước Flash Sale.

### 3.2 Flash Sale (PRE-FLASH-SALE)

Mục đích: Giá khuyến mãi Flash Sale không có quy tắc nên cả 5 mục giá bị bỏ qua, kể cả đối chiếu Odoo.

| Mục | Trạng thái | `reason` |
|---|---|---|
| 5 mục giá | `SKIPPED` | `Flash Sale – price not checked` |

### 3.3 Không có trong Odoo (PRE-NOT-IN-ODOO)

Mục đích: Sản phẩm không có trong file Odoo thì không biết cấu hình, giá gốc, bản quyền, người nhận; các mục cần Odoo không kiểm được.

| Mục | Trạng thái | `reason` |
|---|---|---|
| `price` | `MANUAL` | `Not in Odoo export – cannot check` |
| `name_pattern` | `MANUAL` | `Not in Odoo export – configuration unknown` |
| `price_signals`, `odoo_msrp`, `odoo_retail`, `odoo_compare_at`, `name_recipient`, `name_license`, `name_odoo` | `SKIPPED` | `Not in Odoo export` |
| `desc_cover_inside` | `SKIPPED` | `Not in Odoo export – configuration unknown` |

Các mục tên và mô tả không cần Odoo (N2, N3, N4, N5, N8, D1, D3) vẫn chạy bình thường.

---

## 4. Mục `price`

Mục `price` tìm **giá chuẩn** của sản phẩm rồi so với giá bán trên site. Các bước kiểm theo đúng thứ tự:

```mermaid
flowchart TD
    A[Sản phẩm đã qua tiền kiểm] --> B{Có hơn 1 biến thể?}
    B -- có --> B1[MANUAL: Unexpected multiple variants]
    B -- không --> C{Site có giá bán?}
    C -- không --> C1[MANUAL: No selling price found on the site]
    C -- có --> D{Cấu hình có hồ sơ với phần giá?}
    D -- không --> D1[NO_REFERENCE: New configuration ... price not on file]
    D -- có --> E{Cấu hình đơn lẻ nhưng lp_unit_sku lớn hơn 1?}
    E -- có --> E1[MANUAL: Edge case ... sold as a N-pack]
    E -- không --> F{Tiêu đề có từ khóa giá riêng của cấu hình?}
    F -- có --> F1[Dùng giá riêng, so sánh theo mục 5]
    F -- không --> G{Tiêu đề có từ khóa trường hợp biên?}
    G -- có --> G1[Trạng thái ghi trong quy tắc: MANUAL hoặc NO_REFERENCE]
    G -- không --> H[Dùng cách tính giá của cấu hình, mục 6]
    H --> I[So giá bán với giá chuẩn, mục 5]
```

| # | Điều kiện | Trạng thái và câu thông báo |
|---|---|---|
| 1 | Sản phẩm có hơn 1 biến thể | `MANUAL`, `Unexpected multiple variants` |
| 2 | Site không có giá bán | `MANUAL`, `No selling price found on the site` |
| 3 | Cấu hình không có hồ sơ, hoặc hồ sơ không có phần giá (kể cả khi Odoo không ghi cấu hình) | `NO_REFERENCE`, `New configuration '<cấu hình>' – price not on file` (không có cấu hình thì in `None`) |
| 4 | Cấu hình đánh dấu `single_item` (các loại thẻ bán một món như Lovepop Card, Suncatcher Card, Money Holder, Paperpop Card...; không gồm bó hoa, Plushpop Card, Light & Music Card, Ornament Card, Nesting Card) mà `lp_unit_sku` lớn hơn 1 | `MANUAL`, `Edge case: <cấu hình> sold as a <n>-pack (Odoo lp_unit_sku) – the rule price is for one item, check manually`; căn cứ thêm `Size: <n> (Odoo lp_unit_sku)` |
| 5 | Tiêu đề chứa từ khóa trong `title_variants` của cấu hình | Dùng giá riêng của biến thể đó; căn cứ thêm `Variant: '<từ khóa>' in title` |
| 6 | Tiêu đề chứa từ khóa trong `title_edge_cases` | Trạng thái và `reason` ghi trong quy tắc (mặc định `MANUAL`); căn cứ thêm `Edge case: '<từ khóa>' in title` |
| 7 | Còn lại | Cách tính giá của cấu hình (mục 6) |

Từ khóa ở bước 5 và 6 khớp khi tiêu đề **chứa** từ khóa, không phân biệt hoa thường, không đòi ranh giới từ. Nhiều từ khóa thì từ khóa khai báo trước thắng. Bước 5 đứng trước bước 6, nên một cấu hình có thể cho từ khóa một giá thật trong khi cấu hình khác nhận trường hợp biên.

Bước 4 chỉ đọc `lp_unit_sku`, không đọc số trong tiêu đề. Cấu hình nào là `single_item` được đánh dấu trong phần giá của hồ sơ (cách tính `fixed`). Bó hoa (Bouquet, Glitter, Suncatcher, Luxe, Light-Up, Flower Bud) và các cấu hình bán theo set hoặc gói (set kèm sentiment, Notecard Pack, Gift Card Holder...) không đánh dấu `single_item` nên không bị bước này ảnh hưởng: bó hoa bán gói 3 không ra `MANUAL` "Edge case" mà đi tiếp so giá một món.

### 4.1 Nhiều biến thể (PRICE-MAIN-MULTI-VARIANT)

Mục đích: Sản phẩm có hơn 1 biến thể thì không so giá được, chuyển người kiểm.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Sản phẩm trên site có hơn 1 biến thể | `MANUAL` | `Unexpected multiple variants` |

### 4.2 Không có giá bán (PRICE-MAIN-NO-SITE-PRICE)

Mục đích: Site không đọc được giá bán thì không có gì để so.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Site không có giá bán | `MANUAL` | `No selling price found on the site` |

### 4.3 Cấu hình chưa có giá (PRICE-MAIN-NEW-CONFIG)

Mục đích: Cấu hình sản phẩm chưa có giá chuẩn trong hồ sơ thì báo thiếu giá để Vi bổ sung.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Không có hồ sơ, hoặc hồ sơ không có phần giá (kể cả khi Odoo không ghi cấu hình) | `NO_REFERENCE` | `New configuration '<cấu hình>' – price not on file` |

### 4.4 Thẻ bán một món nhưng Odoo ghi gói (PRICE-MAIN-SINGLE-ITEM-PACK)

Mục đích: Cấu hình bán một món (thiệp đơn) mà Odoo ghi số đơn vị lớn hơn 1 là trường hợp biên, giá chuẩn chỉ cho một món nên người kiểm tự xem.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Hồ sơ đánh dấu `single_item` và `lp_unit_sku` lớn hơn 1 | `MANUAL` | `Edge case: <cấu hình> sold as a <n>-pack (Odoo lp_unit_sku) – the rule price is for one item, check manually` |

### 4.5 Từ khóa tiêu đề có giá riêng (PRICE-MAIN-TITLE-VARIANT)

Mục đích: Tiêu đề chứa từ khóa có giá riêng của cấu hình (Gilded Gold, Grand Bouquet) thì dùng giá riêng đó thay giá thường.

Giá riêng khai ở `title_variants` trong hồ sơ (bảng ở mục 6.1) và được so theo mục 5.1; giá được phép `manual_prices` không áp dụng cho giá riêng.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Giá site bằng giá riêng của từ khóa, hoặc thấp hơn và SKU cũ | `PASS` | như mục 5.1 |
| Giá site cao hơn giá riêng | `FAIL` | như mục 5.1 |
| Giá site thấp hơn giá riêng và SKU không được coi là cũ | `MANUAL` | như mục 5.1 |
| Từ khóa chưa có giá cho loại bản quyền của sản phẩm | `NO_REFERENCE` | `No <license\|non-license> price for <cấu hình> · <tên giá riêng> yet – please provide` |

### 4.6 Từ khóa trường hợp biên (PRICE-MAIN-TITLE-EDGE-CASE)

Mục đích: Tiêu đề chứa từ khóa trường hợp biên toàn cục (OK Go, Gilded Gold ở cấu hình chưa có giá riêng) thì không so giá mà ra trạng thái ghi sẵn trong quy tắc.

Từ khóa nằm trong tham số chung `title-keywords`, khóa `title_edge_cases` (mỗi mục có `keyword`, `status`, `reason`).

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Từ khóa ghi trạng thái `MANUAL` hoặc không ghi trạng thái | `MANUAL` | `reason` ghi trong quy tắc |
| Từ khóa ghi trạng thái `NO_REFERENCE` | `NO_REFERENCE` | `reason` ghi trong quy tắc |

---

## 5. Tuổi SKU và kết quả so sánh

### 5.1 So giá bán với giá chuẩn (PRICE-COMPARE)

Mục đích: Giá site bằng giá chuẩn thì đạt, cao hơn thì lỗi; thấp hơn chỉ được chấp nhận khi SKU cũ, SKU mới thì chuyển người kiểm.

Khi đã có một giá chuẩn `E` và giá bán `P`:

| So sánh | Trạng thái | `reason` |
|---|---|---|
| `P` = `E` | `PASS` | không có |
| `P` > `E` | `FAIL` | `Expected $E (<quy tắc áp dụng>), site shows $P` |
| `P` < `E` | phụ thuộc tuổi SKU (bảng dưới) | căn cứ thêm `Age: <giải thích>` |

Khi `P` < `E`:

| Tuổi SKU | Trạng thái | `reason` |
|---|---|---|
| Cũ | `PASS` | `Old SKU – below standard price (permanent sale list): $P vs $E` |
| Hỗn hợp | `MANUAL` | `<giải thích tuổi> – site $P is below $E` |
| Mới | `MANUAL` | `Expected $E (<quy tắc áp dụng>), site shows $P – below the reference, SKU not counted as old (<giải thích tuổi>); check if it is on the permanent sale list` |
| Không xác định | `MANUAL` | `Site $P is below $E and the SKU age is unknown: <giải thích tuổi>` |

Ý nghĩa: giá cao hơn chuẩn luôn lỗi. Giá thấp hơn chuẩn chỉ được chấp nhận khi SKU cũ, vì SKU cũ thường nằm trong danh sách giảm giá thường trực. Mốc cũ/mới chỉ là ước chừng nên với SKU mới thì chuyển cho người kiểm tra (Vi, 2026-11-12). Quy tắc này dùng cho mọi cách tính giá ở mục 6 và cả so sánh theo nhóm (mục 7), **trừ Nesting Card** (mục 6.6), không có phép nới này.

### 5.2 Tuổi SKU

Ngưỡng `old_sku_max` = **5000** (tham số chung `thresholds`): phần số của SKU nhỏ hơn hoặc bằng ngưỡng là SKU cũ. Vi (2026-11-12): "≤ 5000 là cũ, cái nào không khớp thì chuyển kiểm thủ công"; trước đó ngưỡng là 5999.

Phần số của SKU là chuỗi chữ số ngay sau các chữ cái đầu (`LP2637` có số 2637).

| Trường hợp | Tuổi | Giải thích (`Age:`) |
|---|---|---|
| SKU không bắt đầu bằng `VB` / `PA`, số ≤ 5000 | Cũ | `SKU number <n> ≤ 5000` |
| SKU không bắt đầu bằng `VB` / `PA`, số > 5000 | Mới | `SKU number <n> > 5000` |
| SKU không bắt đầu bằng `VB` / `PA`, không có số | Không xác định | `No number in SKU <sku>` |
| `VB` / `PA`, không có thành phần thiết kế | Không xác định | `<sku> is a set/pack SKU without design components in Odoo` |
| `VB` / `PA`, có thành phần không có số | Không xác định | `No number in component SKU(s): <danh sách>` |
| `VB` / `PA`, thành phần có cũ và mới | Hỗn hợp | `Pack mixes old and new SKUs: <SKU cũ> old; <SKU mới> new` |
| `VB` / `PA`, mọi thành phần cũ | Cũ | `Components <danh sách> → old (≤ 5000 = old)` |
| `VB` / `PA`, mọi thành phần mới | Mới | `Components <danh sách> → new (≤ 5000 = old)` |

Với set, bundle và gói (`VB`, `PA`), số của chính SKU đó không phải số thiết kế, nên tuổi lấy từ các SKU thành phần trong Odoo, **bỏ thẻ "Design Sentiment"** (SKU bắt đầu bằng `PD`, hoặc loại sản phẩm là `Design Sentiment`). Ví dụ `VB15998` = `LP2432` (cũ) + `PD15997` (sentiment, bỏ qua), nên tính là cũ. Thành phần không có trong file Odoo vẫn được tính theo số trong SKU. Các SKU khác (`LP`, `CP`, `PD`...) dùng số của chính nó.

Wreaths dùng ngưỡng riêng `wreath_new_min` (cũng ở `thresholds`) để chọn giá chuẩn, và tuổi đó cũng quyết định phép nới SKU cũ (mục 6.5).

---

## 6. Các cách xác định giá chuẩn

Phần giá của mỗi hồ sơ loại sản phẩm ghi đúng một cách tính (`method`). Phép so sánh và trạng thái đều theo mục 5.1. Mỗi cách tính có một mã quy tắc `PRICE-REF-…`.

| Cách tính (`method` trong hồ sơ) | Dùng cho | Mục |
|---|---|---|
| `fixed` | Hầu hết thiệp đơn, bó hoa, set kèm sentiment, Notecard Pack, Gift Card Holder, Slicegami Sculptures, Petal Pressed Notecards | 6.1 |
| `variants` | Plushpop Card, Plushpop & Sentiment Card, Light & Music Card, Light & Music & Sentiment Card, Ornament Card | 6.2 |
| `by_pack_size` | Paperpop Card Pack, Playpop Explorers, Stickerpop, Gift Tag, Moments Card Pack | 6.3 |
| `by_variant_keyword` | Advent Calendar, Adventure Boxes (cùng một bảng giá) | 6.4 |
| `wreath_age` | Wreaths, Wreaths & Sentiment Card | 6.5 |
| `nesting` | Nesting Card | 6.6 |
| `pack` | Các cấu hình gói và bundle (Lovepop Card Pack, Light & Music Card Pack, Ornament Pack, Bouquet & Card Bundle...) | 6.7 |
| `peer_mode` | Centerpiece, Centerpiece & Sentiment Card, Little Blooms (cỡ 5 có giá cố định) | 7 |

Loại sản phẩm không audit (`audited: false`) không có phần giá; mọi mục giá của nó `SKIPPED` ở tiền kiểm (mục 3.1). Câu `MANUAL` `No price method for configuration '<cấu hình>'` của công cụ Python chỉ có khi dữ liệu giá không ghi cách tính nào; hồ sơ luôn ghi một cách tính nên không gặp trường hợp này.

### 6.1 Giá cố định theo bản quyền (PRICE-REF-FIXED)

Mục đích: Giá chuẩn cố định theo bản quyền (license hay non-license), có thể phụ thuộc tuổi SKU (Bouquet) và có giá được phép riêng chuyển người kiểm.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá chuẩn, hoặc thấp hơn và SKU cũ (mục 5.1) | `PASS` |
| Giá site cao hơn giá chuẩn và không nằm trong `manual_prices` | `FAIL` |
| Giá cao hơn chuẩn nhưng nằm trong `manual_prices`; thấp hơn và SKU không cũ; hoặc giá lệch theo tuổi SKU (dưới) | `MANUAL` |
| Chưa có giá cho loại bản quyền của sản phẩm | `NO_REFERENCE` |

Giá chuẩn = giá `license` nếu sản phẩm có bản quyền, ngược lại `non_license`. Quy tắc áp dụng = `<cấu hình> · <license|non-license> = $E`, nếu có kiểu con thì `<cấu hình> · <kiểu> · ...`.

- Giá để trống (`not-sold` hoặc `unknown`, [06, mục 4](./06-mo-rong-quy-tac.md#4-hồ-sơ-loại-sản-phẩm)) hoặc không ghi cho loại bản quyền của sản phẩm nghĩa là chưa có phiên bản đó: `NO_REFERENCE`, `No <license|non-license> price for <cấu hình>[ · <kiểu>] yet – please provide`. Ví dụ Removable Sculpture Card có bản quyền, hay Flower Bud Bouquet không bản quyền (dòng chỉ có bản quyền).
- Giá phụ thuộc tuổi SKU `{old, new}`: hiện chỉ có Bouquet có bản quyền, cũ $26 và mới $24 (Vi, 2026-11-12). Quy tắc áp dụng chung `Bouquet · license = $26 (old) / $24 (new)`.
  - SKU cũ hoặc mới, giá site không bằng giá của tuổi đó nhưng bằng giá của tuổi kia: `MANUAL`, `Site $P is the <new|old>-line price, but the SKU counts as <old|new> (<giải thích>) – rule says $X, check manually`.
  - Các trường hợp khác của SKU cũ hoặc mới: so sánh theo mục 5.1 với giá của tuổi đó, quy tắc áp dụng = `<nhãn> · <old|new> = $X`.
  - Tuổi hỗn hợp hoặc không xác định: giá site bằng giá cũ hoặc giá mới thì `PASS`; ngược lại `MANUAL`, `SKU age unknown (<giải thích>); site $P matches neither $O (old) nor $N (new)`.
- **Giá được phép `manual_prices`**: giá cao hơn chuẩn nhưng có thể hợp lệ, thì `MANUAL` thay vì `FAIL`, `reason` là ghi chú ghi trong hồ sơ. Hiện có: Bouquet & Sentiment Card không bản quyền giá $26, `Priced $26 – may be an old bouquet line at a higher price, check manually` (Vi, 2026-11-12). Chỉ áp dụng cho `prices`, không áp dụng cho giá riêng theo `title_variants`.
- **Từ khóa tiêu đề có giá riêng (`title_variants`)**:

| Từ khóa | Cấu hình | Giá không bản quyền | Có bản quyền |
|---|---|---|---|
| `Gilded Gold` | Lovepop Card | $15 | `NO_REFERENCE` |
| `Gilded Gold` | Suncatcher Bouquet | $34 | `NO_REFERENCE` |
| `Gilded Gold` | Suncatcher Bouquet & Sentiment Card | $36 | `NO_REFERENCE` |
| `Grand Bouquet` | Bouquet | $29 | `NO_REFERENCE` |
| `Grand Bouquet` | Bouquet & Sentiment Card | $31 | `NO_REFERENCE` |

  Gilded Gold là bản nâng cấp của dòng thường nên giá cao hơn; Grand Bouquet không có cấu hình riêng nhưng có giá riêng. Giá lấy theo giá hiện tại trên site (Vi, 2026-11-12). Quy tắc áp dụng ví dụ: `Bouquet · Grand Bouquet · non-license = $29`.
- **Trường hợp biên toàn cục (`title_edge_cases`)**, áp dụng cho mọi cấu hình không có giá riêng cho từ khóa đó:
  - `OK Go`: `MANUAL`, `Edge case: OK Go collaboration – own pricing, check manually`.
  - `Gilded Gold`: `NO_REFERENCE`, `Gilded Gold upgrade – no Gilded Gold price on file for this configuration yet, please provide`.

### 6.2 Kiểu con (PRICE-REF-VARIANTS)

Mục đích: Mỗi kiểu con (Plushpop tiêu chuẩn hay tháo rời, Light & Music, Ornament) có bảng giá riêng; không nhận ra kiểu con thì chuyển người kiểm.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá của kiểu con, hoặc thấp hơn và SKU cũ | `PASS` |
| Giá site cao hơn giá của kiểu con | `FAIL` |
| Không xác định được kiểu con, hai căn cứ mâu thuẫn, hoặc thấp hơn và SKU không cũ | `MANUAL` |
| Kiểu con chưa có giá cho loại bản quyền của sản phẩm | `NO_REFERENCE` |

Mỗi kiểu con có bảng giá riêng (cách tính `variants` trong hồ sơ của cấu hình). Nếu không xác định được kiểu thì `MANUAL`, `reason` là câu mô tả vấn đề dưới đây; căn cứ luôn có một dòng `Subtype: ...` nêu căn cứ.

**Plushpop (`Plushpop Card`, `Plushpop & Sentiment Card`), kiểu `standard` hoặc `removable`:**
1. Ưu tiên loại sản phẩm Odoo: `Removable Plushpop Card` là `removable`, `Plushpop Card` là `standard`. Với set kèm sentiment, xét loại sản phẩm của các thành phần (bỏ thẻ Design Sentiment). Căn cứ: `Subtype: Odoo product type '<loại>'`.
2. Nếu Odoo không cho biết, xét mô tả: có cụm `slide out your character` (không phân biệt hoa thường) là `removable`, không có là `standard`. Căn cứ: `Subtype: description has|lacks 'Slide out your character…' (Odoo type missing)`.
3. Nếu Odoo và mô tả mâu thuẫn, giá vẫn theo Odoo và mục `price_signals` báo (mục 8).

Ví dụ: "'Warm Winter Wishes' Holiday Penguin Plushpop Card" là standard, $19; "Christmas Moose Plushpop Card" là removable, $24.

**Light & Music (`Light & Music Card`, `Light & Music & Sentiment Card`), kiểu `light_up` hoặc `music_lights`:**
- Tìm trong tiêu đề: `Music and Lights` hoặc `Music & Lights` là `music_lights`; `Light-Up` là `light_up`.
- Riêng set kèm sentiment, nếu tiêu đề không có từ khóa nào thì tìm tiếp trong mô tả.
- Cả hai từ khóa: `Light & Music type ambiguous: both keywords in the title|description`.
- Không có từ khóa: `Light & Music type not identifiable (no 'Light-Up' or 'Music and Lights' in the title)`; với set kèm sentiment: `... in the title or description)`.

**Ornament Card, kiểu `metal`, `slicegami` hoặc `classic`:**
- Tiêu đề chứa `Metal Ornament` là metal, `Slicegami Ornament` là slicegami, `Classic Ornament` là classic (xét theo thứ tự này).
- Loại sản phẩm Odoo `Metal Ornament Card` là metal; `Ornament` là slicegami hoặc classic (cùng giá, tiêu đề quyết định tên).
- Mâu thuẫn (Odoo là metal mà tiêu đề nói slicegami/classic, hoặc Odoo là `Ornament` mà tiêu đề nói metal): `Ornament type disagrees: Odoo product type '<loại>', title says <kiểu>`.
- Không mâu thuẫn: ưu tiên tiêu đề, rồi Odoo metal. Không đủ căn cứ: `Ornament type not identifiable`.

Cấu hình có `variants` khác không có cách nhận kiểu: `No subtype rule for configuration '<cấu hình>'`.

### 6.3 Theo cỡ gói (PRICE-REF-PACK-SIZE)

Mục đích: Giá chuẩn theo cỡ gói; cỡ lấy từ lp_unit_sku của Odoo rồi tiêu đề, không xác định hoặc hai nguồn mâu thuẫn thì chuyển người kiểm.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá của cỡ gói, hoặc thấp hơn và SKU cũ | `PASS` |
| Giá site cao hơn giá của cỡ gói | `FAIL` |
| Cỡ gói không xác định hoặc mâu thuẫn, hoặc thấp hơn và SKU không cũ | `MANUAL` |
| Cỡ gói chưa có trong bảng giá, hoặc chưa có giá cho loại bản quyền | `NO_REFERENCE` |

Cách tính `by_pack_size`. Cỡ gói xác định như sau:

| Tình huống | Kết quả |
|---|---|
| `lp_unit_sku` và số "N-Pack" trong tiêu đề đều có và khác nhau | `MANUAL`, `Pack size unclear: Odoo lp_unit_sku = <a>, title says <b>-Pack` |
| `lp_unit_sku` có (lớn hơn 0) | Cỡ = `lp_unit_sku`; căn cứ: `Size: <n> (Odoo lp_unit_sku)` |
| Chỉ tiêu đề có | Cỡ = số trong tiêu đề (nhận `12-Pack`, `12 Pack`, `12Pack`); căn cứ: `Size: <n> (title)` |
| Không có cả hai, cấu hình là Stickerpop | Cỡ 1 (món lẻ); căn cứ: `Size: single (no pack size in title)` |
| Không có cả hai | `MANUAL`, `Pack size not identifiable (no Odoo lp_unit_sku, none in title)` |

Sau khi có cỡ: cỡ chưa có trong bảng giá thì `NO_REFERENCE`, `No price for <cấu hình> <n>-pack yet – please provide` (quy tắc áp dụng = `<cấu hình> · <n>-pack`); cỡ có trong bảng thì lấy giá theo bản quyền như mục 6.1 với nhãn `<n>-pack`.

### 6.4 Theo từ khóa Advent (PRICE-REF-VARIANT-KEYWORD)

Mục đích: Advent Calendar và Adventure Boxes có giá theo từ khóa trong tiêu đề (12 Day, 24 Day, Suncatcher); không đúng một loại thì chuyển người kiểm.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá của loại, hoặc thấp hơn và SKU cũ | `PASS` |
| Giá site cao hơn giá của loại | `FAIL` |
| Tiêu đề không có hoặc có nhiều loại, hoặc thấp hơn và SKU không cũ | `MANUAL` |
| Loại chưa có giá cho loại bản quyền của sản phẩm | `NO_REFERENCE` |

Cách tính `by_variant_keyword`. Tiêu đề chứa `12 Day` hoặc `12-Day` (số ngày dạng `Days` cũng nhận) là `12_day`; `24 Day` là `24_day`; `Suncatcher` là `suncatcher`. Đúng một loại thì lấy giá của loại đó. Nhiều loại: `MANUAL`, `Advent type ambiguous: <danh sách> in title` (danh sách ví dụ `12_day, suncatcher`). Không loại nào: `MANUAL`, `Advent type not identifiable (no '12 Day', '24 Day' or 'Suncatcher' in the title)`.

### 6.5 Vòng hoa (PRICE-REF-WREATH-AGE)

Mục đích: Vòng hoa có giá cũ và mới; tuổi lấy từ số SKU CP so với ngưỡng wreath_new_min, và phép nới SKU cũ dùng tuổi vòng hoa này.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá theo tuổi vòng hoa, hoặc thấp hơn và vòng cũ | `PASS` |
| Giá site cao hơn giá theo tuổi vòng hoa | `FAIL` |
| Không tìm được số SKU CP, hoặc thấp hơn và vòng mới | `MANUAL` |
| Chưa có giá cho loại bản quyền của sản phẩm | `NO_REFERENCE` |

Cách tính `wreath_age`:

1. Lấy SKU `CP` của vòng hoa: chính SKU nếu bắt đầu bằng `CP`, nếu không thì thành phần đầu tiên bắt đầu bằng `CP` (set `VB`).
2. Không có SKU `CP` hoặc không có số: `MANUAL`, `Wreath age unknown: no CP SKU number`.
3. Số `CP` ≥ `wreath_new_min` (hiện **5000**) là vòng mới, nhỏ hơn là vòng cũ. Căn cứ: `Wreath age: <CP> ≥|< 5000 → new|old`.
4. Giá chuẩn theo tuổi vòng hoa; quy tắc áp dụng dạng `Wreaths · new wreath · non-license = $19`. Phép nới "SKU cũ" của mục 5.1 dùng tuổi vòng hoa này, không dùng `old_sku_max`.

Giá hiện tại: Wreaths mới $19, cũ $24, có bản quyền $26 (không phân tuổi); Wreaths & Sentiment Card mới $21, cũ $26, chưa có bản có bản quyền. Ngưỡng đổi từ 5500 xuống 5000 theo Vi, 2026-11-27.

### 6.6 Nesting Card (PRICE-REF-NESTING)

Mục đích: Nesting Card không bản quyền chấp nhận hai giá, có bản quyền một giá; không có phép nới SKU cũ, chỉ ghi chú khi giá và dịp mâu thuẫn.

Cách tính `nesting`. Không có phép nới SKU cũ, không có giá được phép riêng.

| Bản quyền | Giá site | Trạng thái |
|---|---|---|
| Có | $24 | `PASS` |
| Có | khác | `FAIL`, `Expected $24 (Nesting Card · license = $24), site shows $P` |
| Không | $19 hoặc $24 | `PASS` (có thể kèm ghi chú bên dưới) |
| Không | khác | `FAIL`, `Expected $19 or $24 (Nesting Card · non-license = $19 or $24), site shows $P` |

Quy tắc gốc của Vi: không bản quyền có dịp trong tiêu đề thì $24, không có dịp thì $19; site thực tế không theo nhất quán, nên Vi quyết định chấp nhận cả hai giá và chỉ ghi chú khi giá và dịp mâu thuẫn (trạng thái vẫn `PASS`, `reason` là ghi chú, hiển thị rõ trên giao diện):
- Có dịp mà giá $19: `Has occasion '<dịp>' but priced $19 – rule says $24`.
- Không có dịp mà giá $24: `No occasion but priced $24 – rule says $19`.

Dịp lấy từ trường dịp của Odoo, trừ các giá trị `Any time`, `Not Set`, `Not Applicable`, để trống. Nếu Odoo không có thì tìm tên dịp (lấy từ các sản phẩm đang `Active` trong Odoo; chỉ xét trạng thái Shopify, không xét kênh bán) trong tiêu đề, ưu tiên tên dài nhất; so khớp nguyên từ, không phân biệt hoa thường. Dấu nháy cong và thẳng coi như nhau. Căn cứ thêm `Occasion: <dịp hoặc none> (Odoo occasion / title)`.

### 6.7 Gói và bundle (PRICE-REF-PACK)

Mục đích: Gói và bundle có giá cố định theo cỡ, kiểu con hoặc cặp thiệp và bó hoa; không có mục khớp thì so với nhóm cùng loại và kết quả đổi thành thiếu giá chuẩn.

| Trường hợp | Trạng thái |
|---|---|
| Giá site bằng giá cố định của gói (hoặc giá phổ biến của nhóm khi bundle chưa rõ thành phần), hoặc thấp hơn và SKU cũ | `PASS` |
| Giá site cao hơn giá cố định của gói (hoặc giá phổ biến của nhóm khi bundle chưa rõ thành phần) | `FAIL` |
| Cỡ gói hoặc kiểu con của gói không xác định; hoặc đã so với nhóm cùng loại (kể cả khi bundle chưa rõ thành phần) mà chưa có danh mục, nhóm hòa, hoặc giá thấp hơn và SKU không cũ | `MANUAL` |
| Không có mục giá cố định khớp, đã so với nhóm cùng loại | `NO_REFERENCE` |

Cách tính `pack`. Thứ tự: xác định cỡ gói (như mục 6.3; có vấn đề thì `MANUAL`), tìm giá cố định trong hồ sơ của cấu hình (`packs`, `card_bouquet_bundles`), nếu không có thì so với nhóm cùng loại (mục 7).

**Bó hoa kèm thiệp (`Bouquet & Card Bundle`)**: giá cố định theo (loại thiệp, loại bó hoa, bản quyền) trong `card_bouquet_bundles` của hồ sơ.
- Loại thiệp và loại bó hoa lấy từ các thành phần trong Odoo (cấu hình của từng thành phần): Lovepop Card, Suncatcher Card, Plushpop Card (kể cả loại tháo rời), HeartFelt Charm Card, Light & Music Card (nhận `music_lights` hoặc `light_up` từ tên hiển thị); Bouquet, Glitter Bouquet, Suncatcher Bouquet, Luxe Bouquet, Light-Up Bouquet, Flower Bud Bouquet. Ví dụ `VB10394` = `LP8502` (thiệp Lovepop) + `CP8511` (Suncatcher Bouquet).
- Chỉ khi thiếu thành phần mới dùng từ khóa tiêu đề: bó hoa xét `Luxe Bouquet`, `Light-Up Bouquet`, `Flower Buds Bouquet`, `Glitter Bouquet`, `Suncatcher Bouquet`, `Bouquet` (cụ thể trước); thiệp xét phần tiêu đề đứng trước từ khóa bó hoa: `Plushpop`, `Music and Lights`, `Light-Up`, `HeartFelt`, `Suncatcher`, `Pop-Up Card`.
- Căn cứ: `Bundle: <thiệp> + <bó hoa> (Odoo components <SKU...>)` hoặc `Bundle: <thiệp> + <bó hoa> (title keywords; no Odoo components)`.
- Không xác định được cả hai: so với nhóm cùng loại gộp mọi kiểu của cấu hình, cỡ, bản quyền đó, `reason` bắt đầu bằng `Bundle components unknown; ` (ví dụ tiêu đề "Thinking of You Bundle").

**Gói có kiểu con**: Light & Music Card Pack (kiểu `music_lights` / `light_up`, nhận từ tên hiển thị của thành phần, nếu không có thì từ tiêu đề) và Ornament Pack (kiểu `metal` / `slicegami` / `classic`, nhận từ tiêu đề rồi thành phần). Chỉ nhận khi đúng một kiểu; không nhận được: `MANUAL`, `<cấu hình> type not identifiable (title/components)`. Căn cứ thêm `Subtype: <kiểu hoặc unknown>`.

**Kết quả:**
- Có mục khớp trong hồ sơ (kiểu con nếu mục có ghi, cỡ; hoặc thiệp + bó hoa) và có giá cho loại bản quyền: so theo mục 5.1, quy tắc áp dụng = `<tên mục> · <license|non-license> = $E`, ví dụ `Pop-Up Card 4-Pack · non-license = $44`.
- Không có mục khớp, hoặc giá của loại bản quyền để trống (`not-sold`, `unknown`): so với nhóm cùng loại (mục 7) và kết quả đổi thành `NO_REFERENCE`: `No fixed price on file for <tên mục (loại bản quyền) hoặc nhãn nhóm>; compared to peer mode: <kết quả so sánh nhóm>`. Kết quả gốc của so sánh nhóm vẫn được lưu kèm.

Hiện các cấu hình Bouquet Pack, Assorted Pack, Wreath & Card Bundle, Centerpiece & Card Bundle, Ornament Pack chưa có mục gói nào trong hồ sơ nên luôn ra `NO_REFERENCE` (kèm giá phổ biến của nhóm).

---

## 7. So với nhóm cùng loại (PRICE-REF-PEER-MODE)

Mục đích: Cấu hình không có giá cố định thì so với giá bán phổ biến nhất của nhóm cùng loại trên site; cỡ nào có giá cố định (Little Blooms cỡ 5) thì dùng giá đó.

Cách tính `peer_mode`; phép so này cũng dùng cho gói/bundle chưa có giá cố định (mục 6.7). Dùng cho Centerpiece, Centerpiece & Sentiment Card, Little Blooms (các cỡ chưa có giá cố định), và gói/bundle chưa có giá cố định. Giá chuẩn = **giá bán phổ biến nhất** (mode) trong nhóm các sản phẩm cùng loại đang bán trên site.

**Nhóm cùng loại** xác định bởi: cấu hình, kiểu con, cỡ gói, có bản quyền hay không. Kiểu con: với Bouquet & Card Bundle là `<thiệp> + <bó hoa>` (không rõ thì không có kiểu con); với Ornament Pack và Light & Music Card Pack là kiểu của gói (không rõ kiểu thì sản phẩm không thuộc nhóm nào); các cấu hình khác không có kiểu con. Khi không rõ loại bó hoa kèm thiệp, dùng nhóm gộp mọi kiểu con.

**Ai được tính vào nhóm.** Mọi sản phẩm của danh mục đã làm mới, trừ:
- sản phẩm không có trong Odoo, hoặc thuộc cấu hình bỏ qua;
- không có giá bán, hoặc có hơn 1 biến thể;
- có huy hiệu Flash Sale;
- giá site khác `retail_price` của Odoo (giá khuyến mãi không có trong Odoo; Odoo thiếu `retail_price` cũng bị loại);
- không xác định được kiểu con hoặc cỡ gói.

Sản phẩm đang kiểm thường nằm trong nhóm của chính nó. Giá được làm tròn tới cent trước khi đếm.

| # | Điều kiện | Trạng thái | `reason` | Quy tắc áp dụng |
|---|---|---|---|---|
| 1 | Chưa có danh mục sản phẩm đã làm mới | `MANUAL` | `Catalog index missing – run 'refresh-catalog' to compare with peer prices` | `Peer mode · <nhãn nhóm>` |
| 2 | Nhóm rỗng | `PASS` | `No other SKUs to compare` | `Peer mode · <nhãn nhóm>` |
| 3 | Nhóm có 1 đến 2 sản phẩm | `PASS` | `Only <n> SKU(s) to compare (<phân bố>)` | `Peer mode · <nhãn nhóm>` |
| 4 | Từ 3 sản phẩm, hai giá nhiều nhất bằng số lần nhau | `MANUAL` | `No single most common price in the peer group: <phân bố>` | `Peer mode · <nhãn nhóm>` |
| 5 | Từ 3 sản phẩm, có giá phổ biến nhất `M`, giá site bằng `M` | `PASS` | `Matches peer mode (<số lần> of <n> SKUs)` | `Peer mode · <nhãn nhóm> = $M` |
| 6 | Như dòng 5, giá site cao hơn `M` | `FAIL` | `Peer mode is $M (<số lần> of <n> SKUs); this SKU is $P` | `Peer mode · <nhãn nhóm> = $M` |
| 7 | Như dòng 5, giá site thấp hơn `M` | `PASS` nếu SKU cũ, còn lại `MANUAL` (bảng tuổi SKU ở mục 5.1) | như mục 5.1 | `Peer mode · <nhãn nhóm> = $M` |
| 8 | (đứng trước các dòng 1–7) Cỡ có giá cố định trong hồ sơ (`fixed_by_pack_size`) nhưng chưa có giá cho loại bản quyền | `NO_REFERENCE` | `No <license\|non-license> price for <cấu hình> · <cỡ>-pack yet – please provide` | `<cấu hình> · <cỡ>-pack · <license\|non-license>` |

Cỡ có giá cố định và có giá cho loại bản quyền thì so theo mục 5.1 với giá đó, không so với nhóm (giá cao hơn thì `FAIL`).

Khi chưa có danh mục (dòng 1) mà sản phẩm là gói/bundle chưa có giá cố định, kết quả là `NO_REFERENCE` với `reason` `No fixed price on file for <…>; compared to peer mode: Catalog index missing – run 'refresh-catalog' to compare with peer prices`. Với cấu hình `peer_mode` và bó hoa/bundle không rõ thành phần (`Bundle components unknown; …`) thì kết quả là `MANUAL` như dòng 1.

Nhãn nhóm: cấu hình, kiểu con (nếu có), `<cỡ>-pack`, `license` hoặc `non-license`, nối bằng ` · `, ví dụ `Lovepop Card Pack · 5-pack · license`. Phân bố viết dạng `$13 ×5, $15 ×2` (nhiều nhất trước, bằng số lần thì giá thấp trước) và luôn hiện cả trong căn cứ (`Peers: ...`) lẫn chi tiết của kết quả để người dùng xem.

Cả cấu hình `peer_mode` lẫn `pack` đều cần xác định được cỡ gói (mục 6.3); không xác định được thì `MANUAL` với câu ở mục 6.3. Ví dụ Centerpiece không có `lp_unit_sku` và tiêu đề không có "N-Pack" thì nhận `Pack size not identifiable (no Odoo lp_unit_sku, none in title)`.

**Cỡ có giá cố định trong cấu hình `peer_mode`:** Little Blooms cỡ 5 (Notecard 5-Pack) là $20 không bản quyền; có bản quyền thì `NO_REFERENCE`, `No license price for Little Blooms · 5-pack yet – please provide`. Các cỡ khác so với nhóm.

---

## 8. Mục `price_signals` (PRICE-SIGNALS)

Mục đích: Các dấu hiệu phụ (cờ bản quyền trên PDP, tên bản quyền kèm ™ trong tiêu đề, nhựa tháo rời của Plushpop Card) phải khớp Odoo; lệch thì báo người kiểm.

Giá chính vẫn tính theo Odoo; mục này chỉ báo khi dấu hiệu lệch.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Mọi dấu hiệu khớp Odoo | `PASS` | không có |
| Có ít nhất một dấu hiệu lệch Odoo | `MANUAL` | các ghi chú ở bảng dưới, ngăn cách bằng `; ` |

- Quy tắc áp dụng luôn là `Secondary signals agree with Odoo`; căn cứ liệt kê các dấu hiệu đã xét.
- Ở ba trường hợp tiền kiểm (mục 3), mục này là `SKIPPED` như các mục khác.

| Dấu hiệu | Khi nào xét | Ghi chú khi lệch |
|---|---|---|
| Trường `license_property` của PDP so với bản quyền Odoo | Khi PDP có trường `license_property` (`PDP license_property`) | Một bên có bản quyền, bên kia không: `License flag mismatch: Odoo x_taxonomy_license = <tên hoặc none>, PDP license_property = <giá trị hoặc none>`. Giá trị "chưa đặt" (`Not Applicable`, `Not Set`, trống...) coi như không có |
| Tên bản quyền trong tiêu đề kèm ™ hoặc ® | Chỉ khi Odoo không có bản quyền (`title ™ license names`) | `License flag mismatch: title mentions '<tên>™' but Odoo x_taxonomy_license is empty`. Tên bản quyền lấy từ các sản phẩm `Active` trong Odoo (chỉ xét trạng thái Shopify, không xét kênh bán); phân biệt hoa thường; tên dài thử trước; câu luôn in ™ |
| Nhựa tháo rời: loại sản phẩm Odoo so với mô tả | Chỉ với `Plushpop Card` (không phải `Plushpop & Sentiment Card`, vì mô tả của set không có câu này) (`removable plush: Odoo type vs description`) | Khi Odoo cho biết rõ nhưng mô tả không khớp: `Removable plush: Odoo type says removable\|standard, description has\|lacks 'Slide out your character…' – price uses Odoo` |

Căn cứ nghiệp vụ: Odoo `x_taxonomy_license` là nguồn quyết định bản quyền (Vi, 2026-11-12); nếu tên bản quyền xuất hiện trong tiêu đề (ví dụ `Harry Potter™`) hoặc PDP có `license_property` mà Odoo không khớp, người dùng cần được báo để kiểm tra.

---

## 9. Ba mục đối chiếu Odoo

Ba mục này làm nổi bật chênh lệch giữa site và Odoo, không chặn gì. Chúng chạy cho mọi sản phẩm đã qua tiền kiểm, kể cả khi mục `price` là `MANUAL` (ví dụ "nhiều biến thể").

### 9.1 `odoo_msrp`: giá gốc Odoo so với giá chuẩn (PRICE-ODOO-MSRP)

Mục đích: Giá gốc trong Odoo phải bằng giá chuẩn của loại sản phẩm; Bouquet có bản quyền chưa rõ tuổi chấp nhận cả hai giá.

Giá gốc `x_original_msrp_price` so với giá chuẩn đã dùng ở mục `price`. Giá trị trên web = giá gốc Odoo, hoặc `–` khi thiếu. Kiểm theo thứ tự:

| # | Điều kiện | Trạng thái | `reason` |
|---|---|---|---|
| 1 | Sản phẩm là gói, bundle, so theo nhóm cùng loại, hoặc cỡ cố định của cấu hình `peer_mode`, hoặc `by_pack_size` cỡ lớn hơn 1, hoặc trường hợp `single_item` bán thành gói | `SKIPPED` | `Pack/bundle/peer-mode item – Odoo original price is not a single reference` |
| 2 | Không có giá chuẩn (`NO_REFERENCE`, không nhận được kiểu con, trường hợp biên theo tiêu đề, nhiều biến thể, không có giá) | `SKIPPED` | `No reference price to compare` |
| 3 | Giá gốc Odoo thiếu (mục 2) | `MANUAL` | `Missing price in Odoo (x_original_msrp_price)` |
| 4 | Giá gốc bằng một trong các giá chuẩn | `PASS` | rỗng |
| 5 | Còn lại | `FAIL` | `Odoo original price $M, rule $R` |

Quy tắc áp dụng = `Reference <giá>`; có hai giá chuẩn (giá Bouquet có bản quyền khi chưa chốt được tuổi, hoặc Nesting Card không bản quyền) thì liệt kê tăng dần, nối ` or `: `Reference $24 or $26`. Gói và bundle bị bỏ qua vì giá gốc của gói là tổng giá các món lẻ (ví dụ Paperpop 12-pack giá gốc $84 = 12 × $7).

Dự kiến vẫn có nhiều `FAIL` thật khi giá gốc Odoo khác giá chuẩn (ví dụ nhiều Lovepop Card không bản quyền có giá gốc $15); Vi muốn các chênh lệch này được nêu ra. Số lượng cụ thể thay đổi theo dữ liệu nên không ghi ở đây.

### 9.2 `odoo_retail`: giá bán trên site so với `retail_price` của Odoo (PRICE-ODOO-RETAIL)

Mục đích: Giá bán trên site phải bằng retail_price trong Odoo, lệch là nghi ngờ đồng bộ chưa chạy.

Giá trị trên web = giá bán site; quy tắc áp dụng = `Odoo retail_price $X` (hoặc `–`).

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| `retail_price` thiếu | `MANUAL` | `Missing price in Odoo (retail_price)` |
| Giá site bằng `retail_price` | `PASS` | rỗng |
| Khác | `FAIL` | `Site $P, Odoo $R – sync issue?` |

Site không có giá bán thì `reason` là `Site –, Odoo $R – sync issue?`.

### 9.3 `odoo_compare_at`: giá gạch ngang (PRICE-ODOO-COMPARE)

Mục đích: Giá gạch ngang trên site phải khớp x_compare_at_price trong Odoo; mục này chỉ báo người kiểm, không bao giờ lỗi.

So giá gạch ngang trên site với `x_compare_at_price` của Odoo. Giá rỗng và 0 coi như "không có". Giá trị trên web = giá hoặc `none`; quy tắc áp dụng = `Odoo x_compare_at_price $X` hoặc `... none`.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| Cả hai cùng không có, hoặc bằng nhau | `PASS` | rỗng |
| Khác | `MANUAL` | `Site compare-at <$X hoặc none>, Odoo <$Y hoặc none>` |

Mục này không bao giờ `FAIL`.

---

## 10. Hạ cấp khi chưa biết có Flash Sale (PRE-FLASH-UNKNOWN)

Mục đích: Chưa tải trang PDP nên chưa biết có Flash Sale; giá site lệch giá bán Odoo có thể là giá khuyến mãi nên FAIL hoặc MANUAL được hạ thành MANUAL.

| Điều kiện | Trạng thái | `reason` |
|---|---|---|
| PDP chưa tải, giá site khác `retail_price` của Odoo (kể cả Odoo thiếu `retail_price`), và kết quả của `price`, `odoo_retail` hoặc `odoo_compare_at` là `FAIL` hoặc `MANUAL` | `MANUAL` | `reason` cũ, nối thêm ` (Flash Sale status unknown – PDP page not fetched)` |

Khi chưa tải trang PDP, chưa biết sản phẩm có Flash Sale hay không. Giá Flash Sale không có trong Odoo, nên chỉ khi **giá site khác `retail_price` của Odoo** mới có thể là giá khuyến mãi. Trường hợp đó (kể cả Odoo thiếu `retail_price`):

- Kết quả `FAIL` hoặc `MANUAL` của ba mục `price`, `odoo_retail`, `odoo_compare_at` đều thành `MANUAL`, và `reason` được nối thêm ở cuối ` (Flash Sale status unknown – PDP page not fetched)`. Kết quả vốn đã `MANUAL` cũng nhận phần nối thêm.
- `PASS`, `NO_REFERENCE`, `SKIPPED`, và hai mục `price_signals`, `odoo_msrp` không đổi.

Nếu giá site bằng `retail_price` thì không thể là giá khuyến mãi, không hạ cấp, và kết quả giữ nguyên (ví dụ `FAIL` vẫn là `FAIL`).

---

## 11. Ví dụ minh họa

Các ví dụ dùng giá tại thời điểm viết, chỉ để minh họa cách áp dụng. Giả sử không Flash Sale, một biến thể, `retail_price` Odoo bằng giá site.

**Ví dụ 1: SKU cũ bán dưới giá chuẩn.** `LP2637`, Lovepop Card, không bản quyền, giá site $9, giá gốc Odoo $15.
- Giá chuẩn Lovepop Card không bản quyền là $13. 9 < 13; số SKU 2637 ≤ 5000 nên là SKU cũ.
- `price`: `PASS`, `reason` `Old SKU – below standard price (permanent sale list): $9 vs $13`, quy tắc áp dụng `Lovepop Card · non-license = $13`, căn cứ: `License: none (Odoo x_taxonomy_license)`, `Age: SKU number 2637 ≤ 5000`.
- `odoo_msrp`: giá gốc $15 khác $13: `FAIL`, `Odoo original price $15, rule $13`. `odoo_retail`: `PASS`.
- Nếu là `LP5001` (số 5001 > 5000, SKU mới), `price` thành `MANUAL`: `Expected $13 (Lovepop Card · non-license = $13), site shows $9 – below the reference, SKU not counted as old (SKU number 5001 > 5000); check if it is on the permanent sale list`.

**Ví dụ 2: Bouquet có bản quyền, giá cũ trên SKU mới.** `CP5017`, Bouquet, bản quyền `Harry Potter`, giá site $26, giá gốc Odoo $26.
- Giá chuẩn có bản quyền: cũ $26, mới $24. 5017 > 5000 nên SKU mới, giá đúng là $24.
- 26 ≠ 24 nhưng bằng giá của dòng cũ: `MANUAL`, `Site $26 is the old-line price, but the SKU counts as new (SKU number 5017 > 5000) – rule says $24, check manually`, quy tắc áp dụng `Bouquet · license = $26 (old) / $24 (new)`.
- `odoo_msrp`: có hai giá chuẩn; giá gốc $26 nằm trong đó nên `PASS`, quy tắc áp dụng `Reference $24 or $26`.

**Ví dụ 3: so với nhóm cùng loại.** `CP16007`, Centerpiece, không bản quyền, `lp_unit_sku` = 1, giá site $39. Nhóm Centerpiece · 1-pack · non-license có $24 ×4 và $39 ×1.
- Nhóm có 5 sản phẩm; giá phổ biến nhất $24 (4 lần), không hòa. 39 > 24 nên `FAIL`.
- `reason`: `Peer mode is $24 (4 of 5 SKUs); this SKU is $39`. Quy tắc áp dụng: `Peer mode · Centerpiece · 1-pack · non-license = $24`. Căn cứ có `Peers: $24 ×4, $39 ×1`.
- `odoo_msrp`: `SKIPPED`.

**Ví dụ 4: chưa tải PDP, giá site khác giá Odoo.** `LP16500`, Lovepop Card, không bản quyền, giá site $9, `retail_price` Odoo $13, chưa biết Flash Sale.
- Trước hạ cấp: `price` là `MANUAL` (SKU mới, thấp hơn chuẩn $13); `odoo_retail` là `FAIL`, `Site $9, Odoo $13 – sync issue?`.
- 9 ≠ 13 và chưa biết Flash Sale nên cả hai là `MANUAL`, `reason` có thêm ` (Flash Sale status unknown – PDP page not fetched)` ở cuối.
- Nếu giá site là $15 và `retail_price` cũng $15 thì không hạ cấp; `price` vẫn `FAIL`.

---

## 12. Tham số và nơi lưu

Mọi tham số nằm trong cơ sở dữ liệu của app ([06, mục 4 và 5](./06-mo-rong-quy-tac.md#4-hồ-sơ-loại-sản-phẩm)).

| Tham số | Nơi lưu, khóa | Giá trị hiện tại |
|---|---|---|
| Ngưỡng SKU cũ | tham số chung `thresholds`, `old_sku_max` | 5000 |
| Ngưỡng vòng hoa mới | tham số chung `thresholds`, `wreath_new_min` | 5000 |
| Trường hợp biên theo tiêu đề | tham số chung `title-keywords`, `title_edge_cases` (`keyword`, `status`, `reason`) | OK Go, Gilded Gold |
| Cách tính và giá chuẩn | hồ sơ loại sản phẩm (ví dụ `Lovepop Card`), phần `price` | xem trang Quy tắc (trang Quy tắc đang làm) |
| Từ khóa tiêu đề có giá riêng | hồ sơ, `price.title_variants` | Gilded Gold, Grand Bouquet |
| Giá được phép (không `FAIL`) | hồ sơ, `price.manual_prices` | Bouquet & Sentiment Card $26 |
| Giá gói cố định | hồ sơ của cấu hình gói, `price.packs` | xem trang Quy tắc (trang Quy tắc đang làm) |
| Giá bó hoa kèm thiệp cố định | hồ sơ `Bouquet & Card Bundle`, `price.card_bouquet_bundles` | xem trang Quy tắc (trang Quy tắc đang làm) |

Giá để trống (`not-sold` hoặc `unknown`) nghĩa là chưa có phiên bản đó, và kết quả là `NO_REFERENCE`. Giá cố định của Little Blooms chỉ có hiệu lực ở `fixed_by_pack_size` trong hồ sơ; mục gói `Little Blooms (Notecard 5-Pack)` (`price.packs` của cùng hồ sơ) hiện không được dùng, nên sửa giá ở đó sẽ không có tác dụng. Tên loại sản phẩm của hồ sơ phải trùng đúng với `x_taxonomy_product_line` của Odoo. Cách thêm hoặc sửa quy tắc xem [06-mo-rong-quy-tac.md](./06-mo-rong-quy-tac.md); quy tắc nằm ở đâu xem [01, mục 6](./01-du-lieu-dau-vao.md#6-quy-tắc-trong-cơ-sở-dữ-liệu).

---

## 13. Quyết định nghiệp vụ và câu hỏi còn mở

**Quyết định của Vi (2026-11-12)**
- Giá so sánh là giá bán, không phải giá gạch ngang.
- Bản quyền theo `x_taxonomy_license`; không dùng `lp_licensed_product`.
- Ngưỡng SKU cũ giảm từ 5999 xuống 5000; SKU mới bán dưới chuẩn thì chuyển kiểm thủ công.
- Bouquet có bản quyền: cũ $26, mới $24.
- Grand Bouquet và Gilded Gold có giá riêng; Gilded Gold ở cấu hình chưa có giá thì cần Vi cung cấp (`NO_REFERENCE`).
- OK Go: trường hợp biên, luôn `MANUAL`.
- Cấu hình đơn lẻ bán thành gói (ví dụ Money Holder 3-pack): cấu hình đúng, trường hợp biên, `MANUAL`.
- Bouquet & Sentiment Card không bản quyền giá $26: có thể là bó hoa cũ, `MANUAL` thay vì `FAIL`.
- Giá mới: Pop-Up Card 3-Pack không bản quyền $34; Plushpop Card & Bouquet không bản quyền $34.
- Nesting Card: chấp nhận $19 hoặc $24 cho không bản quyền, chỉ ghi chú khi giá và dịp mâu thuẫn.
- Giá Flash Sale chưa có quy tắc nên bỏ qua.

**Quyết định của Vi (2026-11-27):** ngưỡng vòng hoa mới 5000 (trước đó 5500).

**Câu hỏi còn mở**
1. Gói hỗn hợp cũ và mới mà giá thấp hơn chuẩn: hiện `MANUAL`, Vi chưa quyết định cách xử lý nên không tự đoán.
2. Giá gốc Odoo của set `VB10713` (Enchantingly Eerie Halloween Wreath and Sentiment Set for Niece) hiện là $26 trong khi giá chuẩn là $21, nên `odoo_msrp` là `FAIL`. Cần xác nhận giá Odoo hay quy tắc đã đổi so với 2026-11-17, hay đây là phát hiện thật.
3. Giá bó hoa kèm thiệp có Plushpop tháo rời (loại thiệp `plushpop_removable`) chưa có cặp nào trong hồ sơ `Bouquet & Card Bundle`; cần Vi cung cấp nếu loại này xuất hiện.
4. Các cấu hình gói chưa có giá cố định (Bouquet Pack, Assorted Pack, Wreath & Card Bundle, Centerpiece & Card Bundle, Ornament Pack) đang luôn là `NO_REFERENCE`; cần Vi cung cấp giá.
5. Câu `Catalog index missing – run 'refresh-catalog' ...` nhắc một lệnh tên `refresh-catalog`; cần quyết định cách người dùng làm mới danh mục trong ứng dụng và có đổi câu thông báo cho khớp không.
