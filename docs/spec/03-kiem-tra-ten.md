# 03 – Nhóm kiểm tra tên (N1–N9)

Nhóm kiểm tra tên đánh giá **tiêu đề sản phẩm trên site** (title của PDP). Có 9 mục kiểm tra. Mô hình kết quả, ý nghĩa các
trạng thái: [README.md](README.md). Dữ liệu đầu vào, danh sách cấu hình bỏ qua, chỉ mục catalog:
[01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md). Cách thêm/sửa quy tắc, hồ sơ loại sản phẩm và tham số chung: [06-mo-rong-quy-tac.md](06-mo-rong-quy-tac.md).
Mỗi mục dưới có mã quy tắc trong tiêu đề và dòng "Mục đích:" chép nguyên văn từ danh mục quy tắc.
Nhóm mô tả và hình ảnh: [04-kiem-tra-mo-ta-va-hinh-anh.md](04-kiem-tra-mo-ta-va-hinh-anh.md).

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Dữ liệu và quy tắc](#2-dữ-liệu-và-quy-tắc)
3. [N1 `name_pattern`](#3-n1-name_pattern-name-n1)
4. [N2 `name_pack_hyphen`](#4-n2-name_pack_hyphen-name-n2)
5. [N3 `name_trademark`](#5-n3-name_trademark-name-n3)
6. [N4 `name_format`](#6-n4-name_format-name-n4)
7. [N5 `name_spelling`](#7-n5-name_spelling-name-n5)
8. [N6 `name_recipient`](#8-n6-name_recipient-name-n6)
9. [N7 `name_license`](#9-n7-name_license-name-n7)
10. [N8 `name_duplicate`](#10-n8-name_duplicate-name-n8)
11. [N9 `name_odoo`](#11-n9-name_odoo-name-n9)

## 1. Tổng quan

| Mã | Mục kiểm tra | Câu hỏi | Cần Odoo |
|---|---|---|---|
| N1 | `name_pattern` | Tiêu đề có đúng mẫu tên của cấu hình sản phẩm không? | có (cấu hình) |
| N2 | `name_pack_hyphen` | Có luôn viết `#-Pack` (có gạch nối) không? | không |
| N3 | `name_trademark` | Từ thương hiệu có đúng ký hiệu ™/® không? | không |
| N4 | `name_format` | Khoảng trắng, dấu câu, ngoặc, chữ hoa đầu từ có đúng không? | không |
| N5 | `name_spelling` | Có từ nghi sai chính tả không? | không |
| N6 | `name_recipient` | Người nhận trong tiêu đề bộ Sentiment có khớp Odoo không? | có |
| N7 | `name_license` | Tên bản quyền (license) trong tiêu đề có đúng thương hiệu/nhân vật không? | có |
| N8 | `name_duplicate` | Có trùng tiêu đề với sản phẩm khác không? | không (cần chỉ mục catalog) |
| N9 | `name_odoo` | Tiêu đề site có bằng tên front-end trong Odoo không? | có |

**Nguyên tắc chung.** Cấu hình sản phẩm (Odoo `product_configuration`) **luôn lấy từ Odoo, không bao giờ suy từ tiêu
đề**; nếu suy từ tiêu đề thì sản phẩm đặt tên sai sẽ bị xếp nhầm nhóm và không bao giờ bị bắt. Mỗi kết quả mang kèm
tiêu đề (giá trị trên site), quy tắc áp dụng và lý do (`reason`) cho người duyệt.

**Thứ tự quyết định cho một sản phẩm:**

1. Cấu hình thuộc danh sách bỏ qua (`Subscription Pack`, `Service-Other`, `Service-SAS`, `Unassigned`,
   `Other (Do Not Use)`, `Not Applicable`): cả 9 mục `SKIPPED`, lý do `Not audited: <cấu hình>`.
2. Sản phẩm không có trong file Odoo:

   | Mục | Trạng thái | Lý do |
   |---|---|---|
   | N1 | `MANUAL` | `Not in Odoo export – configuration unknown` |
   | N6, N7, N9 | `SKIPPED` | `Not in Odoo export` |
   | N2, N3, N4, N5, N8 | vẫn chạy bình thường | |

3. Còn lại: chạy cả 9 mục.

## 2. Dữ liệu và quy tắc

| Dữ liệu | Dùng ở |
|---|---|
| Tiêu đề trên site | tất cả |
| Odoo `product_configuration` | N1, N6 |
| Odoo `x_taxonomy_recipient` (người nhận) | N6 |
| Odoo `x_taxonomy_license` (tên bản quyền), `lp_licensed_brand_id` (thương hiệu) | N7 |
| Odoo `x_front_end_name_edit` (tên front-end) | N9 |
| Chỉ mục catalog (tiêu đề của mọi sản phẩm) | N8 |

Quy tắc nằm trong cơ sở dữ liệu của app ([01, mục 6](01-du-lieu-dau-vao.md#6-quy-tắc-trong-cơ-sở-dữ-liệu)):

| Nơi lưu | Khóa | Dùng ở |
|---|---|---|
| hồ sơ loại sản phẩm, phần tên | `patterns`, `pattern_set` hoặc `rule: pass_all` | N1 |
| tham số chung `naming` | `pattern_sets` (bộ mẫu tên dùng chung) | N1 |
| tham số chung `naming` | `trademarks` | N3 |
| tham số chung `naming` | `capitalization_whitelist` | N4 |
| tham số chung `spelling` | `brand_words` (cũng dùng cho D3, file 04) | N5 |
| tham số chung `recipients` | `recipients`, `language_prefixes` | N6 |

Tên bản quyền dùng cho N5 và N7 lấy từ các sản phẩm Odoo đang **Active** (chỉ xét trạng thái Shopify `x_shopify_status`, không xét kênh bán; xem [01, mục 3.4](01-du-lieu-dau-vao.md#34-giá-trị-chưa-đặt)). Thương hiệu của một bản
quyền = thương hiệu xuất hiện nhiều nhất trong Odoo cho bản quyền đó (hòa thì lấy thương hiệu gặp trước trong file Odoo).
Bản quyền "không có" khi giá trị rỗng, `Not Applicable`, `Not Set`, `False`, `None` hoặc `-`.

## 3. N1 `name_pattern` (NAME-N1)

Mục đích: Mỗi cấu hình sản phẩm có một hoặc vài mẫu tên chuẩn; tiêu đề phải khớp một mẫu, không khớp thì giải thích phần khác biệt.

### 3.1 Cách ghi mẫu tên

Trong hồ sơ loại sản phẩm, phần tên có `patterns` (danh sách mẫu — khớp **một** mẫu là đạt), hoặc `pattern_set` (tên một bộ mẫu dùng chung trong tham số chung `naming`), hoặc `rule: pass_all`:

| Ký hiệu trong mẫu | Nghĩa |
|---|---|
| `{name}` | tên thiết kế: văn bản tự do, **không được rỗng** |
| `{n}` | một số nguyên (cỡ pack) |
| `{recipient}` | người nhận, không rỗng (dùng cho bộ Sentiment) |
| `[ … ]` | phần tùy chọn |
| chữ còn lại | phải đúng từng ký tự: **phân biệt hoa/thường**, kể cả ™ ® dấu `:` ngoặc |

Khoảng trắng đầu/cuối tiêu đề được bỏ qua khi so mẫu (N4 sẽ báo chúng). `rule: pass_all` = cấu hình không có quy tắc
tên (luôn đạt); loại không audit (`audited: false`) thì không kiểm tra (`rule: skip`). Nhiều cấu hình dùng chung một
mẫu qua một bộ mẫu dùng chung (ví dụ mọi cấu hình `… & Sentiment Card` dùng `{name} Sentiment Set[ for {recipient}]`).

Ví dụ: `{name} Pop-Up Card` (Lovepop Card); `Stickerpop™: {name} ({n}-Pack)` hoặc
`Stickerpop™: {name} (Assorted {n}-Pack)` (Stickerpop); `{name} Loooooong Card™ (Expands to 2 feet)` hoặc
`… (Expands to 18 inches)` (Loooooong Card — cỡ đúng chỉ biết qua ảnh nên nhận cả hai); `{name} Ornament Card`
(dạng chung của Ornament Card; khi đó kiểm tra giá sẽ `MANUAL` vì chưa biết kiểu ornament — xem
[02-kiem-tra-gia.md](02-kiem-tra-gia.md)).

Ghi chú theo Vi (2026-11-13): `Playpop Card`, `Playpop Explorers` và `Stickerpop` có dấu `:` ngay sau tên thương hiệu
(`Playpop Card™: {name}`); `Little Blooms` kết thúc `(Notecard {n}-Pack)`.

### 3.2 Quy tắc, theo thứ tự

| # | Điều kiện | Trạng thái | Lý do / câu quy tắc |
|---|---|---|---|
| 1 | cấu hình chưa có hồ sơ, hoặc hồ sơ chưa có phần tên | `NO_REFERENCE` | `No naming rule for configuration '<cấu hình>' – please provide` |
| 2 | `rule: skip` (hồ sơ `audited: false`) | `SKIPPED` | `Not audited: <cấu hình>` |
| 3 | `rule: pass_all` | `PASS` | câu quy tắc `<cấu hình>: any title` |
| 4 | khớp ít nhất một mẫu | `PASS` | câu quy tắc liệt kê các mẫu |
| 5 | không khớp mẫu nào | `FAIL` | câu giải thích (3.3); căn cứ `Configuration: <cấu hình> (Odoo)` |

Câu quy tắc liệt kê mẫu dưới dạng rút gọn: `{name}` và `{recipient}` hiện là `…`, `{n}` là `#`, các mẫu nối bằng
` or `. Ví dụ `"… Pop-Up Card"`. (Việc bỏ qua cả sản phẩm theo cấu hình do danh sách bỏ qua ở mục 1 quyết định;
`rule: skip` chỉ làm N1 không chạy.)

### 3.3 Câu giải thích khi `FAIL`

Thử lần lượt từng kiểu lỗi; kiểu đầu tiên đúng thì dùng:

| # | Kiểu lỗi | Khi nào | Câu hiển thị |
|---|---|---|---|
| 1 | chỉ sai chữ hoa/thường | bỏ qua hoa/thường thì tiêu đề khớp một mẫu | `Wrong capitalization: '<từ trên site>' should be '<từ đúng>'` (nhiều lỗi nối bằng `; `) |
| 2 | chỉ thiếu gạch nối của `#-Pack` | thêm gạch nối thì khớp một mẫu | `Missing hyphen: write '12-Pack', not '12 Pack'` |
| 3 | chỉ sai ký hiệu ™/® | bỏ hết ™ ® khỏi mẫu và tiêu đề thì khớp | `<™/®> in the wrong place or missing: the title should <end/start> with '<mong đợi>', but it <end/start>s with '<đang có>'` |
| 4 | phần cố định khác | các trường hợp còn lại | `<cấu hình> titles should <end/start> with '<mong đợi>', but this one <end/start>s with '<đang có>'`, nếu còn mẫu khác thì nối `. Other accepted forms: '…', '…'` |

Cách so ở kiểu 3 và 4: mẫu bắt đầu bằng `{name}` thì so **phần đuôi** (`end`) — các từ cố định đứng sau tên thiết kế;
ngược lại so **phần đầu** (`start`). Với nhiều mẫu, chọn mẫu giống tiêu đề nhất. Chữ `#` trong phần mong đợi được thay
bằng số của site nếu từ đó có dạng số, nếu không hiển thị `'3-Pack' (any pack size)`. Các mẫu khác liệt kê với `#` là `3`.

Ví dụ (minh họa):

| Tiêu đề | Cấu hình | Kết quả |
|---|---|---|
| `Holiday Penguin Pop-Up Card` | `Plushpop Card` | `FAIL`: `Plushpop Card titles should end with 'Plushpop Card', but this one ends with 'Pop-Up Card'` |
| `Purple Lilacs Pop-up Card` | `Lovepop Card` | `FAIL`: `Wrong capitalization: 'Pop-up' should be 'Pop-Up'` |
| `Christmas Favorites 12 Pack` | `Lovepop Card Pack` | `FAIL`: `Missing hyphen: write '12-Pack', not '12 Pack'` |
| `Delicate Floral Basket Paperpop Card®` | `Paperpop Card` | `FAIL`: `® in the wrong place or missing: the title should end with 'Paperpop® Card', but it ends with 'Paperpop Card®'` |
| `Stickerpop™ Monarch Butterfly` | `Stickerpop` | `FAIL`: `Stickerpop titles should start with 'Stickerpop™:', but this one starts with 'Stickerpop™'. Other accepted forms: 'Stickerpop™: … (Assorted 3-Pack)'` (Stickerpop có hai mẫu; mẫu giống tiêu đề nhất được dùng để giải thích, mẫu còn lại liệt kê sau `Other accepted forms`) |
| `Anything At All` | `Assorted Pack` | `PASS` |

## 4. N2 `name_pack_hyphen` (NAME-N2)

Mục đích: Cỡ gói luôn viết có gạch nối, ví dụ 12-Pack; số, dấu cách rồi Pack là lỗi.

Chỉ cần tiêu đề. Chạy với mọi cấu hình, kể cả khi không có Odoo. Câu quy tắc: `Always '#-Pack'`.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| có chỗ viết "số + dấu cách + Pack" (không phân biệt hoa/thường, nên `4 pack` cũng lỗi) | `FAIL` | mỗi chỗ một đoạn `Missing hyphen: use '12-Pack' (found '12 Pack')`, nối bằng `; ` |
| không có chỗ nào | `PASS` | – |

## 5. N3 `name_trademark` (NAME-N3)

Mục đích: Từ thương hiệu luôn đi kèm đúng ký hiệu ™ hoặc ®; không có ký hiệu đôi hay cách rời.

Dữ liệu: `trademarks` trong tham số chung `naming` — từ → dạng đầy đủ. Hiện có: `Loooooong Card™`,
`HeartFelt Charm Card™`, `Petal Pressed™`, `PopPals™`, `Paperpop®`, `Lovepop Press™`, `Lovepop Moments™`,
`Playpop Card™`, `Playpop Explorers™`, `Stickerpop™`, `Slicegami Ornament Card™`.

Mỗi lần từ thương hiệu xuất hiện trong tiêu đề (phân biệt hoa/thường, không nằm dính trong từ khác), xét ngay sau từ đó:

| Ngay sau từ thương hiệu | Lỗi |
|---|---|
| đúng ký hiệu, rồi lại thêm ký hiệu nữa | `Doubled symbol after <từ>` |
| đúng ký hiệu | không lỗi |
| khoảng trắng rồi ký hiệu | `Space before the symbol after <từ>` |
| ký hiệu sai (® thay vì ™ hoặc ngược lại) | `Wrong symbol after <từ>: '<ký hiệu sai>', should be '<ký hiệu đúng>'` |
| không có ký hiệu | `Missing <ký hiệu> after <từ>` |

Ngoài ra, ở **toàn tiêu đề** (kể cả tên bản quyền): ký hiệu đôi → `Doubled ™/® symbol`; có dấu cách đứng trước ™/® (và chưa
có lỗi `Space before…` ở trên) → `Space before ™/®`.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| có ít nhất một lỗi ở trên | `FAIL` | các lỗi (bỏ trùng) nối bằng `; ` |
| không có lỗi | `PASS` | – |

Câu quy tắc: `Required: <dạng đầy đủ của các từ
có trong tiêu đề>`, nếu tiêu đề không chứa từ nào thì `Brand words keep their ™/®; no doubled or spaced symbols`.

Ví dụ: `Heavenly Angel HeartFelt Charm Card` → `Missing ™ after HeartFelt Charm Card`; `… Card®` →
`Wrong symbol after HeartFelt Charm Card: '®', should be '™'`; `Harry Potter ™ Pop-Up Card` → `Space before ™/®`.

N3 không biết cấu hình: `… Paperpop Card®` trượt cả N1 và N3 (`Missing ® after Paperpop`).

## 6. N4 `name_format` (NAME-N4)

Mục đích: Bắt lỗi trình bày cứng (khoảng trắng, dấu câu, ngoặc) là lỗi, còn chữ đầu từ viết thường chỉ là gợi ý cho người kiểm.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| có lỗi trình bày (bước 1) | `FAIL` | các lỗi nối bằng `; ` |
| bước 1 sạch, có từ nghi viết thường (bước 2) | `MANUAL` | `Possible capitalization issue: '<từ>', …` |
| không có lỗi và không có từ nghi | `PASS` | – |

**Bước 1 — lỗi cứng (`FAIL`).** Gom mọi lỗi, nối bằng `; `:

| Lỗi | Khi nào |
|---|---|
| `Leading/trailing space` | có khoảng trắng đầu hoặc cuối (kể cả khoảng trắng không ngắt) |
| `Double space` | hai dấu cách liền nhau |
| `Non-breaking space, tab or line break` | có khoảng trắng không ngắt, tab, xuống dòng |
| `Space before punctuation` | dấu cách ngay trước `, . : ; ! ?` |
| `Doubled punctuation` | có `..` `,,` `::` `;;` `,.` `.,` — trừ khi tiêu đề có `...` hoặc `…` |
| `Unmatched ()`, `Unmatched []`, `Unmatched “”` | số ngoặc mở khác số ngoặc đóng |
| `Unmatched "` | số dấu `"` thẳng lẻ |

Tiêu đề kết thúc bằng khoảng trắng không ngắt cho cả hai lỗi `Leading/trailing space` và
`Non-breaking space, tab or line break`. Câu quy tắc: `No stray spaces/punctuation; Title Case`.

**Bước 2 — chữ hoa đầu từ (`MANUAL`)**, chỉ khi bước 1 sạch. Tiêu đề viết Title Case. Từ nghi viết thường là từ bắt
đầu bằng chữ thường, **trừ**:

- các từ nằm trong ngoặc kép (`"…"`, `“…”`, hoặc `'…'` mở đầu một từ);
- từ nhỏ `a an and the of for to in on with or at by from` — được viết thường ở giữa tiêu đề, nhưng **vẫn bị báo nếu đứng
  đầu tiêu đề hoặc ngay sau dấu `:`**;
- từ có chữ hoa bên trong (kiểu `iPhone`);
- từ trong `capitalization_whitelist` (so đúng chữ; Vi 2026-11-13: `feet inches is are be this it my you as x de los`).

Tách từ chỉ theo dấu cách, nên `Mother-in-law` là một từ. Có nghi vấn → `MANUAL`:
`Possible capitalization issue: 'real', 'x'`, câu quy tắc `Title Case (small words may be lowercase)`. Không có → `PASS`.

Ví dụ: `The real MVP Birthday Cat Pop-Up Card` → `MANUAL`, `Possible capitalization issue: 'real'`;
`Love is the Way Pop-Up Card` → `PASS`.

## 7. N5 `name_spelling` (NAME-N5)

Mục đích: Gợi ý từ nghi sai chính tả bằng từ điển tiếng Anh cộng danh sách cho phép và từ trong tên bản quyền; chỉ báo người kiểm, không bao giờ lỗi.

Không tự sửa.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| bộ kiểm tra chính tả không có | `SKIPPED` | `Spell checker not available` |
| có từ nghi sai | `MANUAL` | `Possible typo: 'A', 'B'` |
| không có từ nghi | `PASS` | – |

Từ điển: danh sách từ tiếng Anh kèm ứng dụng, cộng danh sách từ cho phép `brand_words` (tham số chung `spelling`; công cụ Python gọi là `spellcheck_whitelist`) và các từ trong tên bản quyền. Quy tắc:

1. Bỏ qua các đoạn trong ngoặc kép và các từ bị kiểm duyệt có dấu `*` (ví dụ `Sh*t`).
2. Mỗi từ gồm chữ cái (kể cả có dấu), nháy giữa từ và gạch nối (`Pop-Up`, `Mother's`). Số không được kiểm tra.
3. Nếu **cả từ có gạch nối** nằm trong whitelist (`Pop-Up`, `Purr-fect`) thì bỏ qua.
4. Ngược lại tách theo gạch nối và xét từng phần: bỏ đuôi rút gọn (`'s 're 've 'll 'd 'm 't`); bỏ qua phần rỗng, **viết hoa
   toàn bộ** (`MVP`), một ký tự, nằm trong whitelist, hoặc là từ của một tên bản quyền.
5. Phần còn lại không có trong từ điển → cả từ bị ghi là nghi vấn.

Khác D3 (file 04): N5 **có** kiểm từ viết hoa chữ cái đầu (tiêu đề toàn tên riêng cần whitelist).

Có nghi vấn → `MANUAL`: `Possible typo: 'A', 'B'` (sắp theo thứ tự chữ cái). Không có → `PASS`. Câu quy tắc:
`English dictionary + whitelist`.

Ví dụ: `Happy Birhtday Cake Pop-Up Card` → `Possible typo: 'Birhtday'`; `Purr-fect Day You’re Pawsome Pop-Up Card` → `PASS`;
`Harry Potter™ Quorblex Express Pop-Up Card` → `Possible typo: 'Quorblex'` (Harry/Potter đã là từ bản quyền).

Whitelist được nạp từ kho tiêu đề thật ngày 2026-11-12 (tên riêng, nhân vật bản quyền, tiếng Tây Ban Nha, chơi chữ cố ý);
Vi có thể bỏ từ nào khỏi danh sách.

## 8. N6 `name_recipient` (NAME-N6)

Mục đích: Với bộ Sentiment, người nhận sau chữ for trong tiêu đề phải khớp nhãn người nhận trong Odoo, chấp nhận các từ gần nghĩa đã khai báo.

**Phạm vi.** Chỉ cấu hình có `& Sentiment Card` trong tên; còn lại `SKIPPED` — `Not a sentiment set`.

Người nhận trong tiêu đề = phần sau `Sentiment Set for ` (ví dụ `Mom`). Odoo dùng nhãn phân loại ("Any mom", "Grandmother"…), không
phải từ trong tiêu đề, nên tham số chung `recipients` ghi, cho mỗi nhãn Odoo, các từ được chấp nhận
trong tiêu đề. Quy tắc theo Vi (2026-11-13): từ gần nghĩa được chấp nhận (Friend ~ Bestie, Best friend ~ Friend); người khác
thì không (Grandfather → "Pop" sai; Wife → "Husband" sai). Từ so không phân biệt hoa/thường.

**Thứ tự quyết định:**

| # | Điều kiện | Trạng thái | Lý do |
|---|---|---|---|
| 0 | cấu hình không phải bộ Sentiment (phạm vi ở trên) | `SKIPPED` | `Not a sentiment set` |
| 1 | tiêu đề không có "Sentiment Set for …" | `PASS` | `No recipient in the title` |
| 2 | (sau khi bỏ tiền tố ngôn ngữ) Odoo là người nhận chung: `Anyone`, `Anyone you love`, `Not Set`, `Not Applicable` hoặc rỗng | `MANUAL` | `Title says 'for <người nhận>', Odoo Recipient is generic (<giá trị Odoo hoặc empty>)` |
| 3 | nhãn Odoo chưa có trong danh sách người nhận | `MANUAL` | `Odoo Recipient '<nhãn>' is not in the recipient list on the Rules page (Shared settings)` |
| 4 | cụm sau "for" nằm trong danh sách chấp nhận của nhãn | `PASS` | – |
| 5 | còn lại | `FAIL` | `Title says 'for <người nhận>', Odoo Recipient = <nhãn>` |

- **Tiền tố ngôn ngữ** (`language_prefixes`, hiện `Spanish`): đứng trước người nhận thì bỏ qua (`for Spanish Mom` = `Mom`,
  Vi 2026-11-13); khi đó kết quả ghi căn cứ `Language prefix 'Spanish' ignored`.
- Câu ở bước 3 còn nhắc tên file cũ của công cụ Python; danh sách người nhận nay là tham số chung `recipients`.
- So **cả cụm** sau "for", không tách từ: `for Mom and Dad` không khớp `Mom`.
- Nhãn có danh sách rỗng (`In remembrance`, `LGBTQ`) → tiêu đề nào nêu người nhận cũng `FAIL`.
- Câu quy tắc: `Odoo Recipient = <nhãn>` (hoặc `none`).
- `Granddaughter`/`Grandson` → "Great Granddaughter"/"Great Grandson" hiện `FAIL` (khác thế hệ) cho đến khi Vi quyết định khác.

| Nhãn Odoo | "for …" | Kết quả (minh họa) |
|---|---|---|
| `Any mom` | `Mom`, `Spanish Mom` | `PASS` |
| `Grandmother` | `Grandma` | `PASS` |
| `Friend` | `Bestie` | `PASS` |
| `Grandfather` | `Pop` | `FAIL` |
| `Anyone you love` | `Partner` | `MANUAL` |
| nhãn chưa khai báo | `Mom` | `MANUAL` |
| bất kỳ | (không có "for …") | `PASS` |

## 9. N7 `name_license` (NAME-N7)

Mục đích: Sản phẩm có bản quyền thì tiêu đề chỉ được nêu thương hiệu hoặc nhân vật của bản quyền đó; chỉ nêu tên của thương hiệu khác mới là lỗi; tên khác cùng thương hiệu được chấp nhận.

Quy tắc của Vi (2026-11-13, thay quy tắc "dạng viết phổ biến nhất"): tên bản quyền trong Odoo là cố định, tiêu đề site có
thể biến thể một chút; **chỉ sai thương hiệu hoặc sai nhân vật mới là lỗi**.

**Cách tìm tên bản quyền trong tiêu đề:**

- Tên bản quyền của sản phẩm: không phân biệt hoa/thường; ™/® đi kèm được chấp nhận; nháy cong = nháy thẳng; dấu `,` và `.`
  trong tên là tùy chọn (`Monsters Inc` khớp `Monsters, Inc.`); `&` = `and` (`Mickey & Friends` = `Mickey and Friends`).
- Tên bản quyền **khác** (để phát hiện nhầm): mọi tên bản quyền của catalog đều được xét, kể cả từ thông thường như
  `Up`, `Elf`, `Wicked`. Để tránh nhầm, tên khác chỉ tính khi **đứng riêng thành từ**, **phân biệt hoa/thường**, và
  **không tính khi nằm trong từ có gạch nối** (`Up` trong `Pop-Up` không tính). Tên nằm trọn trong một tên dài hơn cũng
  tìm thấy thì bỏ (`Friends` trong `Mickey and Friends`).

**Thứ tự quyết định:**

| # | Điều kiện | Trạng thái | Lý do |
|---|---|---|---|
| 1 | sản phẩm không có bản quyền | `SKIPPED` | `Not licensed` |
| 2 | tiêu đề có tên bản quyền của sản phẩm | `PASS` | – (căn cứ `Title has '<đoạn tìm thấy>'`) |
| 3 | không có tên bản quyền khác | `PASS` | `License name '<bản quyền>' not written as in Odoo – title wording varies, accepted` |
| 4 | có tên khác với thương hiệu **khác** (cả hai thương hiệu đều biết) | `FAIL` | `Title names '<tên>' (<thương hiệu tên>), but the Odoo license is '<bản quyền>' (<thương hiệu>)` |
| 5 | có tên khác nhưng một trong hai thương hiệu chưa biết | `MANUAL` | `Title names '<tên>', … Odoo license is '<bản quyền>' – brand unknown, check the character` |
| 6 | mọi tên khác **cùng thương hiệu** | `PASS` | `Title uses '<tên>' – same brand (<thương hiệu>), accepted as a variation` |

Ưu tiên khi có nhiều tên khác: `FAIL` > `MANUAL` > `PASS`. Tên đầu tiên theo vị trí trong tiêu đề được dẫn trong câu `FAIL`.
Câu quy tắc: `Odoo license <bản quyền> (<thương hiệu>); title must not name another brand/character`.

Ví dụ (minh họa; thương hiệu: Harry Potter = Warner Bros, Mickey Mouse và Up = Disney, Star Wars = Star Wars, Wicked chưa biết):

| Tiêu đề | Bản quyền Odoo | Kết quả |
|---|---|---|
| `Harry Potter Dobby Pop-Up Card` | `Harry Potter` | `PASS` (™ không bắt buộc) |
| `Hogwarts Express Pop-Up Card` | `Harry Potter` | `PASS` (không nêu bản quyền khác) |
| `Star Wars™ Darth Vader™ Pop-Up Card` | `Harry Potter` | `FAIL`: `Title names 'Star Wars' (Star Wars), but the Odoo license is 'Harry Potter' (Warner Bros)` |
| `Disney's Mickey and Friends Christmas 5-Pack` | `Mickey Mouse` | `PASS`: `Title uses 'Mickey and Friends' – same brand (Disney), accepted as a variation` |
| `Wicked Glinda Pop-Up Card` | `Harry Potter` | `MANUAL` (Wicked chưa biết thương hiệu) |
| `Hot Air Balloon Pop-Up Card` | `Harry Potter` | `PASS` (`Up` trong `Pop-Up` không tính) |

Câu hỏi mở: ở bước 2 (tên bản quyền của chính sản phẩm) quy tắc gạch nối ở trên **không** áp dụng; nếu bản quyền của sản
phẩm là một từ thường như `Up`, tiêu đề có `Pop-Up` vẫn được coi là "có tên đúng". Cần Vi xác nhận đây là hành vi mong muốn.

## 10. N8 `name_duplicate` (NAME-N8)

Mục đích: Không có hai sản phẩm trên site cùng tiêu đề, so không phân biệt hoa thường, khoảng trắng và kiểu nháy.

- **Phạm vi so sánh:** mọi sản phẩm trong chỉ mục catalog (lần làm mới catalog gần nhất), trừ sản phẩm có cấu hình thuộc
  danh sách bỏ qua. Sản phẩm không có trong Odoo vẫn được tính và vẫn được kiểm tra N8.
- **Hai tiêu đề coi là trùng** khi giống nhau sau khi: không phân biệt hoa/thường, gộp khoảng trắng, coi nháy cong = nháy thẳng.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| chưa có chỉ mục catalog | `MANUAL` | `Catalog index missing – run 'refresh-catalog'` |
| không sản phẩm nào khác trùng | `PASS` | – (câu quy tắc `Unique title across the site`) |
| có sản phẩm khác trùng | `FAIL` | `Another product has exactly the same title: <ai>` (một sản phẩm) hoặc `<n> other products have exactly the same title: <ai>; <ai>` |

Mỗi `<ai>` = `<SKU hoặc "no SKU"> · <giá> (/products/<handle>)`; giá dạng `$13` hoặc `$13.50`, bỏ phần giá nếu không có.

Ví dụ: `Santa Down the Chimney Christmas Pop-Up Card` (LP5809) và `Santa Down the  Chimney christmas Pop-Up Card` (LP5758, $13)
→ sản phẩm đầu `FAIL`: `Another product has exactly the same title: LP5758 · $13 (/products/santa-chimney-1)`.

## 11. N9 `name_odoo` (NAME-N9)

Mục đích: Tiêu đề trên site phải bằng tên front-end trong Odoo, lệch là nghi ngờ đồng bộ chưa chạy.

Tên front-end là trường Odoo `x_front_end_name_edit`.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| tên front-end Odoo rỗng hoặc là giá trị "chưa đặt" | `MANUAL` | `Odoo front-end name is empty` |
| hai tên bằng nhau | `PASS` | – (câu quy tắc `Odoo: '<tên Odoo>'`) |
| khác nhau | `FAIL` | `Odoo: '<tên Odoo>', site: '<tiêu đề site>' – sync issue?` |

So sánh **phân biệt hoa/thường**; chỉ bỏ qua khác biệt khoảng trắng và kiểu nháy cong/thẳng. Tên Odoo có đuôi ` - EOL` (hàng ngừng bán) **không** được bỏ đuôi khi so sánh: sản phẩm còn bán trên web mà tên Odoo đã ghi ` - EOL` sẽ `FAIL` với `Odoo: '… - EOL', site: '…' – sync issue?`. Khi `FAIL`, giao diện còn
hiển thị khác biệt theo từng ký tự (đoạn Odoo có, đoạn site có).

Ví dụ: Odoo `Mother's Day Pop-Up Card`, site `Mothers Day Pop-Up Card` → `FAIL`, ký tự `'` bị thiếu ở site;
Odoo `Mother's Day  Pop-Up Card` và site `Mother’s Day Pop-Up Card` → `PASS`.
