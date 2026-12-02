# 06. Chuẩn quy tắc chung: quy tắc nằm ở đâu, thêm/sửa/xoá thế nào, đặc tả mục kiểm tra mới

Tài liệu này dành cho người quyết định nghiệp vụ và người viết đặc tả. Nó nói quy tắc chấm sản phẩm được lưu ở đâu và ai đổi được, mỗi quy tắc có mã nào, việc thêm/sửa/xoá quy tắc đi qua những bước nào (hôm nay và khi có màn hình sửa), app kiểm gì khi nạp quy tắc, cách mô tả một mục kiểm tra mới, các nguyên tắc mọi quy tắc phải giữ và quy trình ghi nhận quyết định. Xem thêm: [README.md](README.md), [01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md), [02-kiem-tra-gia.md](02-kiem-tra-gia.md), [03-kiem-tra-ten.md](03-kiem-tra-ten.md), [04-kiem-tra-mo-ta-va-hinh-anh.md](04-kiem-tra-mo-ta-va-hinh-anh.md), [05-ket-qua-review-va-done.md](05-ket-qua-review-va-done.md).

Quy ước: phần nào là **CHƯA LÀM** (mục tiêu của plan sau cutover) được đánh dấu rõ như vậy. Mọi chỗ không có dấu đó là cách app đang chạy.

## 1. Quy tắc nằm ở đâu

- **Quy tắc chấm sản phẩm** (hồ sơ của từng loại sản phẩm và các tham số chung) nằm trong **cơ sở dữ liệu (CSDL) của app**. App chấm theo quy tắc trong CSDL, không đọc file quy tắc nào khi chạy.
- **Mọi thay đổi quy tắc đều được ghi lịch sử**: ai đổi, lúc nào, đổi ở đơn vị nào (một loại sản phẩm hay một nhóm tham số chung), trường nào, giá trị cũ → giá trị mới, lý do và nguồn của thay đổi (ví dụ "khởi tạo từ bộ quy tắc gốc", hay "đồng bộ từ Python" trước ngày chuyển).
- **Danh mục quy tắc** (mã quy tắc, mục đích, các kết quả có thể ra) do lập trình viên giữ cùng chương trình, trong thư mục `rules/catalog/`. Vi sẽ xem được danh mục trên trang Quy tắc (trang Quy tắc đang làm); việc Vi ghi chú hay ghi quyết định cho một mã quy tắc là việc của plan sau (CHƯA LÀM, xem mục 6).
- **Bản sao lưu CSDL gồm cả quy tắc và lịch sử của chúng.** Khôi phục một bản sao lưu là đưa quy tắc về đúng lúc sao lưu.
- **Phiên bản cấu trúc**: mỗi đơn vị quy tắc được lưu kèm số phiên bản cấu trúc của nó. Khi một bản app mới đổi cách sắp xếp dữ liệu quy tắc, dữ liệu cũ được nâng cấp tự động ở lần mở đầu tiên và việc nâng cấp được ghi vào lịch sử như một lần thay đổi. Bản app cũ gặp quy tắc do bản mới hơn ghi thì tạm dừng kiểm tra và báo, không đoán.

Giá trị hiện tại của từng quy tắc sẽ xem được trên trang Quy tắc của app (đang làm; liên kết sẽ được thêm khi trang ra mắt).

## 2. Ba lớp và vì sao tách

| Lớp | Là gì | Ai giữ | Đổi thì sao |
|---|---|---|---|
| Danh mục quy tắc | danh sách các quy tắc chấm, mỗi quy tắc một mã, một câu mục đích và các kết quả có thể ra | lập trình viên, cùng chương trình | đổi danh mục là đổi chương trình: phải sửa code, đặc tả và chạy kiểm tra tương đương |
| Hồ sơ loại sản phẩm | mọi quy tắc của một loại sản phẩm (Product Configuration trong Odoo): giá, mẫu tên, yêu cầu mô tả | dữ liệu trong CSDL | đổi dữ liệu, không đổi chương trình; có lịch sử |
| Tham số chung | các giá trị dùng chung cho mọi loại sản phẩm: ngưỡng, từ khoá, danh sách từ, người nhận, cột Odoo, mùa vụ | dữ liệu trong CSDL | như trên |

Tách như vậy để: (1) phần lớn thay đổi hằng ngày (giá, mẫu tên, từ được phép) là đổi dữ liệu, không cần lập trình viên viết code; (2) cách chấm (điều kiện nào ra trạng thái nào) chỉ đổi khi có đặc tả và lập trình viên làm, nên kết quả không âm thầm đổi nghĩa; (3) mỗi thay đổi dữ liệu có người, ngày và lý do để tra lại.

## 3. Mã quy tắc

- Mỗi quy tắc trong danh mục có một **mã quy tắc** dạng `<NHÓM>-<TÊN>`, chữ in hoa, chữ số và gạch nối. Nhóm là một trong `PRE` (tiền kiểm), `PRICE` (giá), `NAME` (tên), `DESC` (mô tả), `SEASON` (mùa vụ), `IMAGE` (ảnh). Ví dụ `PRICE-ODOO-MSRP`, `NAME-N6`, `DESC-D2`.
- Mã **không bao giờ đổi và không bao giờ dùng lại** cho quy tắc khác, kể cả sau khi quy tắc bị ngừng.
- Mỗi quy tắc có trạng thái `active` (đang chạy) hoặc `disabled` (đã gỡ khỏi chương trình; mã vẫn giữ trong danh mục để tra lại). `disabled` chỉ ghi nhận việc đã gỡ, không phải công tắc bật/tắt lúc chạy (chủ dự án, 2026-12-01).
- Mã quy tắc khác với mã mục kiểm tra (`price`, `name_pattern`…): một mục kiểm tra có thể do nhiều quy tắc cho kết quả (ví dụ mục `price` có các bước `PRICE-MAIN-…` và các cách tính giá `PRICE-REF-…`). Kết quả kiểm tra hiện không ghi mã quy tắc; người duyệt đi từ dòng kết quả tới mã qua mục kiểm tra và đặc tả.

## 4. Hồ sơ loại sản phẩm

Mỗi loại sản phẩm (đúng giá trị Product Configuration trong Odoo, ví dụ `Lovepop Card`) có một hồ sơ. Hồ sơ thay cho các mục của loại đó từng nằm rải trong bốn file quy tắc giá, gói, tên và mô tả của công cụ Python.

| Trường | Nghĩa |
|---|---|
| `configuration` | tên loại sản phẩm, phải trùng đúng từng chữ với Odoo |
| `group` | nhóm để xếp trên trang Quy tắc: `card` (thẻ), `sentiment-set` (bộ kèm thẻ lời chúc), `floral` (hoa), `sized` (bán theo cỡ), `pack-bundle` (gói, bundle), `not-audited` (không audit), `ungrouped` (chưa xếp nhóm). Chỉ để hiển thị, kiểm tra không đọc |
| `audited` | `false` = loại không audit: mọi mục `SKIPPED` (quy tắc `PRE-NOT-AUDITED`); hồ sơ như vậy không có phần giá và tên |
| `price` | cách tính giá (một trong 8 cách dưới) và các giá của cách đó |
| `name` | mẫu tên riêng (`patterns`), hoặc tên một bộ mẫu dùng chung (`pattern_set`, nằm trong tham số chung), hoặc `pass_all` (không có quy tắc tên, tiêu đề nào cũng đạt) |
| `description` | yêu cầu dòng Cover/Inside: `auto` (mặc định: thẻ đơn thì cần), `exempt` (không bao giờ cần), `old_exempt` (SKU cũ được miễn), `front` (dùng một dòng `Front:`), `required` (luôn cần) |
| `notes` | ghi chú tự do |
| `decision` | quyết định của cả hồ sơ: ai (`decided_by`), ngày (`decided_on`), nguồn (`source`), ghi chú (`note`) |

**8 cách tính giá**, mỗi cách ứng với một quy tắc trong danh mục (chi tiết ở [02, mục 6 và 7](02-kiem-tra-gia.md#6-các-cách-xác-định-giá-chuẩn)):

| Cách tính | Dùng cho | Mã quy tắc |
|---|---|---|
| `fixed` | giá cố định theo bản quyền; có thể kèm giá theo tuổi SKU, từ khoá tiêu đề có giá riêng (`title_variants`), giá được phép (`manual_prices`), đánh dấu bán một món (`single_item`) | `PRICE-REF-FIXED` |
| `variants` | giá theo kiểu con (Plushpop, Light & Music, Ornament) | `PRICE-REF-VARIANTS` |
| `wreath_age` | vòng hoa: giá cũ và mới theo số SKU CP | `PRICE-REF-WREATH-AGE` |
| `nesting` | Nesting Card: các giá được phép | `PRICE-REF-NESTING` |
| `peer_mode` | không có giá cố định, so với giá phổ biến nhất của nhóm cùng loại; có thể có giá cố định cho vài cỡ | `PRICE-REF-PEER-MODE` |
| `by_pack_size` | giá theo cỡ gói | `PRICE-REF-PACK-SIZE` |
| `by_variant_keyword` | giá theo từ khoá loại trong tiêu đề (Advent) | `PRICE-REF-VARIANT-KEYWORD` |
| `pack` | gói và bundle: giá cố định theo cỡ, kiểu con, hoặc cặp thẻ + bó hoa | `PRICE-REF-PACK` |

**Giá để trống có hai nghĩa, ghi rõ nghĩa nào**: `not-sold` = "không bán bản này" (ví dụ không có bản có bản quyền), `unknown` = "chưa xác nhận" (lẽ ra có giá nhưng chưa ai chốt). Cả hai đều cho kết quả `NO_REFERENCE` như trước; khác nhau ở chỗ `unknown` được đếm là việc còn phải làm. Lúc nhập từ Python (trước ngày chuyển), mọi giá trống được ghi là `unknown` cho tới khi có người xác nhận.

**Quyết định cho từng mục**: ngoài quyết định của cả hồ sơ, từng giá, từng cỡ gói, từng giá được phép, từng mục gói và từng cặp thẻ + bó hoa đều có thể mang quyết định riêng (ai, ngày, nguồn, ghi chú). Mục chưa có quyết định chỉ được đếm, không chặn gì.

## 5. Tham số chung

Tám nhóm tham số dùng chung cho mọi loại sản phẩm. Mỗi nhóm là một đơn vị lưu và có lịch sử riêng. Cột cuối nói khoá nào dùng cho mã quy tắc nào.

| Nhóm | Khoá | Dùng cho |
|---|---|---|
| `thresholds` (ngưỡng) | `old_sku_max` (ngưỡng SKU cũ) | `PRICE-COMPARE`, `PRICE-MAIN-TITLE-VARIANT`, `PRICE-REF-FIXED`, `PRICE-REF-VARIANTS`, `PRICE-REF-PACK-SIZE`, `PRICE-REF-VARIANT-KEYWORD`, `PRICE-REF-PEER-MODE`, `PRICE-REF-PACK`, `PRICE-ODOO-MSRP`, `DESC-D2` |
| | `wreath_new_min` (ngưỡng vòng hoa mới) | `PRICE-REF-WREATH-AGE` |
| | `min_paragraph_words` (số từ tối thiểu của đoạn mô tả) | `DESC-D1` |
| `title-keywords` (từ khoá tiêu đề) | `title_edge_cases` (từ khoá biến sản phẩm thành trường hợp biên ở mọi loại) | `PRICE-MAIN-TITLE-EDGE-CASE` |
| `naming` (đặt tên) | `pattern_sets` (bộ mẫu tên dùng chung) | `NAME-N1` |
| | `trademarks` (từ thương hiệu và ký hiệu ™/®) | `NAME-N3` |
| | `capitalization_whitelist` (từ được viết thường) | `NAME-N4` |
| `spelling` (chính tả) | `brand_words` (từ được phép khi kiểm chính tả tên, cũng dùng cho mô tả) | `NAME-N5`, `DESC-D3` |
| | `description_words` (từ được phép khi kiểm chính tả mô tả) | `DESC-D3` |
| `recipients` (người nhận) | `recipients` (nhãn người nhận Odoo → các từ chấp nhận), `language_prefixes` (tiền tố ngôn ngữ) | `NAME-N6` |
| `odoo-columns` (bảng cột Odoo) | `columns` (tên cột Odoo của từng trường) | không có mã quy tắc: dùng khi nạp file Odoo ([01, mục 3](01-du-lieu-dau-vao.md#3-dữ-liệu-từ-odoo)) |
| `seasons` (mùa vụ) | `occasions` (các dịp, cách tính ngày, từ khoá nhận collection) | `SEASON-GAP` |
| | `lookahead_days`, `membership_max_age_hours`, `calendar_max_age_days`, `excluded` | trang mùa vụ và lịch lễ ([05, mục 9](05-ket-qua-review-va-done.md#9-collection-của-một-dịp-lễ-part-a-và-lịch-dịp)) |
| `collection-children` (bubble nhập tay) | `parents` (collection cha → các collection con) | không có mã quy tắc: dùng khi đọc collection mà chưa đọc được trang cha |

Hai danh sách chính tả giữ riêng như công cụ Python; gộp chúng là một thay đổi hành vi cần quyết định (xem mục 13).

## 6. Hai cách làm, tách bạch: hiện tại và mục tiêu

### 6.1 Trước ngày chuyển (lịch sử)

Tới ngày chuyển 2026-12-02, công cụ Python là nguồn của quy tắc: app chép chín file quy tắc của Python và nhập vào CSDL bằng bước đồng bộ; các lần nhập đó còn trong lịch sử với nguồn `python-sync`. Ngày 2026-12-02 chủ dự án chuyển hẳn sang app: bước đồng bộ và các bản sao file đã gỡ.

### 6.2 Hiện tại (từ ngày chuyển, trước khi có màn hình sửa)

- **CSDL của app là nguồn duy nhất của quy tắc.** Người dùng gửi yêu cầu, lập trình viên đổi quy tắc trong CSDL theo yêu cầu đó; mỗi lần đổi ghi lịch sử (ai, lúc nào, giá trị cũ → mới, lý do).
- **Cài mới (CSDL chưa có quy tắc):** app tự khởi tạo từ bộ quy tắc gốc `rules/rules-seed.json` (bộ quy tắc xuất từ CSDL lúc chuyển), thành một lần thay đổi có nguồn `seed`. CSDL đã có quy tắc thì không bao giờ bị ghi đè. Máy mới nên **khôi phục bản sao lưu mới nhất** (có cả quy tắc và lịch sử); bộ quy tắc gốc chỉ là mặc định ban đầu.
- **Danh sách loại sản phẩm không audit** suy ra từ các hồ sơ có `audited: false`; không còn danh sách riêng trong chương trình.

### 6.3 Mục tiêu (plan sau cutover) — CHƯA LÀM

Những điều dưới đây **chưa có trong app**; chúng là mục tiêu của một plan sau ngày chuyển:

- Vi tự thêm, sửa, xoá và nhập quy tắc trên màn hình (một người dùng, trên máy của Vi, không cần đăng nhập).
- Lỗi được báo ngay tại ô đang sửa.
- Trước khi lưu, xem trước bao nhiêu kết quả kiểm tra sẽ đổi.
- Hoàn tác một thay đổi.
- Nhập/xuất bảng giá bằng Excel.
- Ghi chú và quyết định cho một mã quy tắc trong danh mục, lưu trong CSDL theo mã.

Riêng việc **xem** quy tắc, danh mục và lịch sử thay đổi không phải đợi plan sau: nó đến cùng các trang Quy tắc đang làm.

## 7. Thêm, sửa, xoá: ai làm, ở đâu

Cột "Hiện tại" là cách làm từ ngày chuyển (mục 6.2). Cột "Mục tiêu" là **CHƯA LÀM** (mục 6.3). Cột cuối là phần chỉ lập trình viên làm được.

| Việc | Hiện tại | Mục tiêu (plan sau, CHƯA LÀM) | Cần lập trình viên |
|---|---|---|---|
| Thêm / sửa / xoá loại sản phẩm (giá, gói, mẫu tên, Cover/Inside, từ khoá tiêu đề có giá riêng, giá được phép `MANUAL`) | gửi yêu cầu → lập trình viên đổi trong CSDL (có lịch sử) | Vi làm trên màn hình, ghi quyết định | – |
| Đổi tham số chung (ngưỡng, từ thương hiệu, từ được phép, người nhận, mùa vụ, bubble nhập tay, cột Odoo) | như trên | như trên | – |
| Đổi danh sách loại sản phẩm không audit | như trên (đổi trường `audited` của hồ sơ) | như trên | – |
| Thêm cách tính giá mới (cách thứ 9) | viết đặc tả | viết đặc tả | code, cấu trúc hồ sơ, một mục `PRICE-REF-…` mới trong danh mục, kiểm tra tương đương với kết quả cũ |
| Thêm / sửa quy tắc (điều kiện, trạng thái) | viết đặc tả theo mẫu ở mục 10 | như cũ | code, danh mục (`purpose`, `outcomes`) và đặc tả trong cùng một lần thay đổi, kiểm tra tương đương |
| Ngừng một quy tắc | quyết định | quyết định | gỡ code; trong danh mục đặt `status: disabled`, `code: removed`; mã giữ nguyên |
| Ghi chú / quyết định cho một quy tắc của danh mục | báo lập trình viên | Vi ghi trên màn hình (lưu CSDL theo mã) | – |

Nghiệm thu một thay đổi dữ liệu: kiểm tra lại các collection bị ảnh hưởng và xem số `FAIL`/`MANUAL`/`NO_REFERENCE` có đổi như dự kiến. Ví dụ "thêm một loại thẻ mới": hôm nay lập trình viên tạo hồ sơ đó trong CSDL theo yêu cầu; sau khi có màn hình sửa, Vi tạo hồ sơ mới trên màn hình. Muốn biết ai đổi giá: lịch sử quy tắc của loại sản phẩm đó (sẽ xem được trên trang Quy tắc, trang Quy tắc đang làm; tới lúc đó hỏi lập trình viên).

Hành vi khi quy tắc đổi (mọi cách làm):

- Có hiệu lực ở lần kiểm tra kế tiếp. Kết quả đã có không tự đổi: phải kiểm tra lại collection. Sản phẩm đang Done không được kiểm tra lại; muốn theo quy tắc mới thì bỏ Done (xem [05](05-ket-qua-review-va-done.md)).
- Loại sản phẩm chưa có hồ sơ, hoặc hồ sơ chưa có phần giá hay phần tên, thì kết quả là `NO_REFERENCE` ("cần cung cấp"), không phải `FAIL`. Loại mới thường cần cả giá, tên và (nếu là thẻ đơn) yêu cầu mô tả.

## 8. App kiểm gì khi nạp quy tắc

Mỗi lần quy tắc được nạp vào CSDL hoặc đọc ra để chấm, app kiểm cả bộ. Vấn đề chia ba mức: **chặn** (không kiểm tra theo bộ quy tắc này), **cảnh báo** (hiện trên trang Quy tắc, vẫn kiểm tra), **chỉ đếm**.

**Chặn:**

| Mã lỗi | Nghĩa |
|---|---|
| `UNIT_SCHEMA_INVALID` | một hồ sơ hoặc một nhóm tham số sai cấu trúc (khoá lạ, thiếu khoá bắt buộc, sai kiểu) |
| `DUPLICATE_CONFIGURATION` | hai hồ sơ cho cùng một loại sản phẩm |
| `DUPLICATE_LIST_KEY` | một khoá lặp lại trong danh sách có khoá (cỡ gói, giá được phép, từ thương hiệu, người nhận) |
| `UNKNOWN_PATTERN_SET` | hồ sơ trỏ tới một bộ mẫu tên không có |
| `ODOO_COLUMN_REQUIRED_MISSING` | bảng cột Odoo thiếu cột cho trường bắt buộc |
| `ODOO_COLUMN_DUPLICATE_FIELD` | một trường được khai báo hai lần trong bảng cột Odoo |
| `SEASON_DUPLICATE_OCCASION` | một dịp khai báo hai lần |
| `CHILDREN_DUPLICATE_PARENT`, `CHILDREN_DUPLICATE_HANDLE` | bubble nhập tay: một collection cha khai báo hai lần, hoặc một bubble hai lần dưới cùng một cha |
| `COMPILED_SHAPE_INVALID` | quy tắc không dựng lại được thành dạng bộ kiểm tra đọc |
| `RULE_STORED_JSON_INVALID` | một dòng quy tắc trong CSDL bị hỏng |
| `RULES_EMPTY` | CSDL không có quy tắc nào (và bộ quy tắc gốc không khởi tạo được) |
| `RULES_STALE` | quy tắc trong CSDL không đưa được về cấu trúc của bản app này; CSDL vẫn giữ bộ cũ |
| `RULE_SCHEMA_TOO_NEW`, `RULE_SCHEMA_UNKNOWN`, `RULES_NEED_UPGRADE` | quy tắc do bản app mới hơn ghi, hoặc ở phiên bản cấu trúc mà app không nâng cấp được, hoặc chưa được nâng cấp |
| `RULES_VERSION_CONFLICT` | có người đổi quy tắc kể từ lúc đọc; lần ghi bị từ chối |

**Cảnh báo:** loại sản phẩm audit mà không có quy tắc giá (`NO_PRICE_RULE`) hoặc quy tắc tên (`NO_NAME_RULE`); loại sản phẩm Odoo đang dùng mà chưa có hồ sơ (`CONFIGURATION_WITHOUT_PROFILE`); hồ sơ chưa xếp nhóm (`PROFILE_UNGROUPED`); có tham số chung nhưng chưa có hồ sơ nào (`RULES_NO_PRODUCT_TYPES`); một mẫu tên nằm ở hai loại sản phẩm (`NAME_PATTERN_OVERLAP`); gói khai trên hồ sơ không dùng cách tính `pack` nên không bao giờ được đọc (`UNUSED_PACKS`); một từ hai lần trong cùng danh sách (`DUPLICATE_LIST_VALUE`); bảng cột Odoo thiếu cột cho trường không bắt buộc (`ODOO_COLUMN_FIELD_MISSING`); cách tính ngày của một dịp không đọc được (`SEASON_DATE_RULE_INVALID`) hoặc một dịp vừa có vừa bị loại trừ (`SEASON_OCCASION_ALSO_EXCLUDED`); tham số chung không quy tắc nào dùng, hoặc quy tắc trỏ tới tham số trống (`UNUSED_SHARED_PARAM`, `CATALOG_PARAM_DANGLING`); một cách tính giá không có đúng một mã `PRICE-REF-…` (`PRICE_METHOD_RULE`).

**Chỉ đếm:** giá "chưa xác nhận" (`NULL_PRICE_UNCONFIRMED`); mục chưa có quyết định (`RULE_WITHOUT_DECISION`). Riêng mục được đổi trong app từ ngày chuyển (2026-12-02) mà chưa có quyết định thì là **cảnh báo** (đọc từ lịch sử; lần khởi tạo, đồng bộ cũ và nâng cấu trúc không tính).

**Từ ngày chuyển, thêm 3 lỗi chặn** (trước đó chỉ là cảnh báo, vì công cụ Python vẫn chạy được với chúng): hai mục gói chồng nhau nên mục sau không bao giờ được dùng (`PACK_KEY_OVERLAP`); một cặp thẻ + bó hoa có hai giá (`CARD_BOUQUET_DUPLICATE`); hai trường cùng đọc một tiêu đề cột Odoo (`ODOO_COLUMN_DUPLICATE_HEADER`). Kiểm tra thứ tư trước đây (`SKIP_LIST_MISMATCH`, danh sách loại không audit lệch với chương trình) đã bỏ: danh sách đó nay suy ra từ hồ sơ.

**Lỗi chặn dừng việc gì:**

| Việc | Bị dừng khi |
|---|---|
| Quét collection, kiểm tra lại, làm mới mùa vụ | có bất kỳ lỗi chặn nào |
| Nạp file Odoo | lỗi chặn ở bảng cột Odoo |
| Trang mùa vụ và lấy lịch lễ | lỗi chặn ở nhóm mùa vụ |
| Làm mới danh sách toàn bộ sản phẩm | lỗi chặn ở bubble nhập tay |

Nạp Odoo, mùa vụ và làm mới danh sách vẫn chạy bằng giá trị tốt gần nhất của nhóm mình khi chỉ nhóm khác bị lỗi. Riêng khi **CSDL không có quy tắc** (`RULES_EMPTY`) hoặc quy tắc do **bản app mới hơn** ghi (`RULE_SCHEMA_TOO_NEW`) thì không có giá trị tốt nào: mọi việc trên đều dừng.

Khi **quy tắc trong CSDL không dùng được** (`RULES_STALE`) hoặc **CSDL không có quy tắc**: mọi việc kiểm tra tạm dừng để không chấm theo quy tắc cũ hay thiếu; quy tắc đang dùng vẫn xem được trên trang Quy tắc; app hiện thông báo bằng tiếng Việt kèm dòng lỗi. Vi báo lập trình viên (gửi kèm dòng lỗi), hoặc nếu cần dùng ngay thì khôi phục bản sao lưu mới nhất.

## 9. Đặc tả và danh mục quy tắc phải khớp nhau

- Danh mục là chủ của hai thứ: câu mục đích (`purpose`) và tập kết quả có thể ra (`outcomes`) của mỗi quy tắc.
- Mỗi quy tắc đang chạy có **một mục trong đặc tả** (file 02, 03, 04, 05) mà tiêu đề chứa mã quy tắc; trong mục đó (từ tiêu đề tới tiêu đề kế tiếp cùng cấp, cấp cao hơn, hoặc có mã quy tắc khác) có dòng "Mục đích:" chép nguyên văn câu `purpose`; tập trạng thái trong bảng kết quả của mục (cột "Trạng thái") bằng đúng tập trạng thái trong `outcomes`.
- Mã quy tắc nào có trong đặc tả cũng phải có trong danh mục, và ngược lại (quy tắc `disabled` chỉ cần được nhắc tới).
- Một bài kiểm thử tự động bắt mọi chỗ lệch. Đổi `purpose` hay `outcomes` mà không sửa đặc tả (hoặc ngược lại) thì kiểm thử đỏ.

## 10. Đặc tả một mục kiểm tra MỚI

Mỗi mục mới phải được mô tả theo mẫu dưới đây, để lập trình viên làm đúng mà không đoán. Điền hết các dòng; chỗ chưa rõ ghi "chưa rõ, hỏi <ai>" và quy tắc tạm là `MANUAL`.

| Mục | Điền gì |
|---|---|
| Tên và mã mục | tên hiển thị (tiếng Anh, ngắn); mã dạng chữ thường có tiền tố của nhóm (`price_…`, `name_…`, `desc_…`); thuộc nhóm nào. Mã không đổi về sau |
| Mã quy tắc | mã trong danh mục quy tắc theo mục 3 (dạng `NAME-…`); một mã cho mỗi nhánh có mục đích riêng. Mã không đổi và không dùng lại |
| Mục đích | lỗi gì trên trang sản phẩm mà mục này bắt; ai bị ảnh hưởng nếu bỏ sót. Câu này thành `purpose` của danh mục |
| Dữ liệu dùng | từng thông tin cần, lấy từ site hay Odoo, trường nào; dữ liệu có thể thiếu thì sao |
| Phạm vi | áp dụng cho loại sản phẩm nào; loại nào `SKIPPED`; có tính cho sản phẩm Flash Sale, sản phẩm không có trong Odoo, sản phẩm nhiều biến thể không |
| Điều kiện theo thứ tự | danh sách đánh số, kiểm tra từ trên xuống, điều kiện đầu tiên đúng thì dừng. Mỗi điều kiện nói rõ so sánh gì với gì, phân biệt hoa thường, dấu nháy, làm tròn |
| Kết quả từng trường hợp | bảng: trường hợp → trạng thái → lý do (đúng từng chữ, tiếng Anh) → giá trị hiển thị ở cột "On site" → nội dung cột "Rule". Tập trạng thái thành `outcomes` của danh mục |
| Căn cứ | thông tin phụ ghi kèm để người duyệt hiểu vì sao (nếu có) |
| Cấu hình | giá trị nào lấy từ hồ sơ loại sản phẩm hoặc tham số chung (nhóm, khoá, ý nghĩa, mặc định khi vắng) |
| Ví dụ | tối thiểu một ví dụ cho mỗi trạng thái có thể ra: dữ liệu vào và kết quả mong đợi |
| Ảnh hưởng | số mục kiểm tra tăng lên; các số đếm, Excel, màn hình duyệt dùng mục này ra sao; có cần thêm vào danh sách nội dung theo dõi của Done không (thường là không) |
| Người quyết định | ai chốt quy tắc, ngày nào, nguồn (tin nhắn, tài liệu) |

Ví dụ rút gọn (mẫu minh hoạ, không phải quy tắc có thật):

- Mục đích: tiêu đề không được kết thúc bằng dấu chấm.
- Dữ liệu: tiêu đề trên site.
- Điều kiện: (1) cấu hình không audit → `SKIPPED`; (2) tiêu đề (đã bỏ khoảng trắng hai đầu) kết thúc bằng `.` → `FAIL`; (3) còn lại → `PASS`.
- Kết quả: `FAIL`, lý do `Title ends with a period`, On site = tiêu đề, Rule = "No trailing period".

## 11. Nguyên tắc mọi quy tắc phải giữ

1. Loại sản phẩm và cấu hình lấy từ Odoo, không đoán từ tiêu đề. Từ khoá trong tiêu đề chỉ dùng cho các ngoại lệ đã được quyết định (`title_variants`, `title_edge_cases`) hoặc để so với những gì Odoo nói.
2. Mỗi trạng thái giữ nguyên nghĩa: `PASS` đạt; `FAIL` sai so với quy tắc đã biết; `MANUAL` cần người xem; `NO_REFERENCE` thiếu quy tắc hoặc giá chuẩn, cần người cung cấp; `SKIPPED` không áp dụng; `PENDING` chưa kiểm tra. Không dùng trạng thái cho nghĩa khác.
3. Không chắc thì `MANUAL`, không đoán là `PASS` hay `FAIL`. Thiếu quy tắc thì `NO_REFERENCE` và nói rõ thiếu gì ("please provide").
4. Sản phẩm Flash Sale: các mục giá là `SKIPPED` ("Flash Sale – price not checked"), vì giá Flash Sale không có trong Odoo. Chưa biết nhãn Flash Sale mà giá lệch thì kết quả giá chuyển thành `MANUAL` kèm ghi chú chưa biết nhãn.
5. Cấu hình không audit thì mọi mục là `SKIPPED` ("Not audited"), và sản phẩm không tính vào so sánh giá cùng nhóm hay tên trùng.
6. Sản phẩm không có trong Odoo thì không biết cấu hình: các mục cần Odoo là `SKIPPED` hoặc `MANUAL` kèm lý do "Not in Odoo export".
7. Mã mục kiểm tra không bao giờ đổi tên hay đổi nghĩa. Kết quả, bản duyệt và Done cũ gắn với mã đó.
8. Lý do hiển thị cho người duyệt viết bằng tiếng Anh, rõ điều gì sai và so với cái gì (ví dụ `Odoo original price $26, rule $21`).
9. Người đã duyệt và Done là việc của người, không bị kiểm tra lại xoá (xem [05](05-ket-qua-review-va-done.md)).
10. Giữ cùng hành vi với công cụ Python cho tới khi chủ dự án quyết định khác; độ lệch cố ý phải được ghi lại (mục 12).

## 12. Quy trình thay đổi quy tắc

1. Quyết định nghiệp vụ được ghi lại bằng chữ: ai quyết định, ngày nào, nội dung, lý do và nguồn. Nơi ghi: danh sách quyết định lệch so với công cụ Python của dự án khi nó khác Python.
2. Đặc tả trong thư mục `docs/spec/` được cập nhật trong cùng thay đổi với hành vi mới: một thay đổi quy tắc không có đặc tả đi kèm là chưa xong.
3. Với đổi dữ liệu quy tắc (hồ sơ, tham số chung; mục 7): lịch sử quy tắc tự ghi người, ngày và giá trị cũ → mới; ghi thêm quyết định (ai, ngày, nguồn) cho mục vừa đổi. Sau đó kiểm tra lại các collection bị ảnh hưởng và xem số FAIL/MANUAL/NO_REFERENCE có đổi như dự kiến.
4. Với mục kiểm tra mới hoặc đổi lý do/trạng thái của mục cũ (mục 10): lập trình viên làm theo đặc tả và cập nhật danh mục quy tắc trong cùng lần thay đổi; người quyết định nghiệm thu bằng các ví dụ trong đặc tả.
5. Sản phẩm đang Done giữ kết quả cũ; ghi rõ trong quyết định nếu cần mở lại chúng.

## 13. Câu hỏi nghiệp vụ còn mở

Quy tắc nay nằm trong CSDL của app, có lịch sử (mục 1); từ ngày chuyển 2026-12-02, CSDL là nguồn duy nhất (mục 6.2). Các câu hỏi dưới đây đã được trả lời một phần như ghi kèm:

- Sau khi chuyển hẳn sang app mới, ai là chủ của các file quy tắc (Vi, nhóm vận hành, hay lập trình viên) và file nào là bản gốc?
  Đã quyết (chủ dự án, 2026-12-01): sau ngày chuyển, bản gốc là quy tắc trong CSDL của app; danh mục quy tắc do lập trình viên giữ.
- Khi bản gốc là file trong app mới, quy trình sửa và duyệt thay đổi quy tắc là gì (ai sửa, ai duyệt, cách thông báo)?
  Hướng đã chọn: Vi tự sửa trên màn hình (mục 6.3, CHƯA LÀM); việc duyệt và thông báo còn mở.
- Thay đổi quy tắc làm đổi kết quả của hàng loạt sản phẩm: có cần so sánh trước/sau và xin xác nhận trước khi áp dụng không?
  Hướng đã chọn: màn hình sửa cho xem trước bao nhiêu kết quả sẽ đổi trước khi lưu (mục 6.3, CHƯA LÀM).

Đã quyết (chủ dự án, 2026-12-01), làm gộp trong một plan riêng sau ngày chuyển, có so sánh kết quả trước/sau: gộp hai danh sách chính tả, xoá gói Little Blooms không dùng, gộp giá Advent/Adventure Boxes. Việc dùng trường `audited: false` của hồ sơ thay cho danh sách không audit trong chương trình đã làm lúc chuyển (2026-12-02), kết quả kiểm tra không đổi.
