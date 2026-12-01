# 04 – Nhóm kiểm tra mô tả và hình ảnh

Hai phần:

- **A. Nhóm mô tả** (`desc_present`, `desc_cover_inside`, `desc_spelling`): kiểm tra tự động trên văn bản mô tả của PDP,
  không dùng hình.
- **B. Hình ảnh so với mô tả** (`image_desc`): AI (Claude Code) xem ảnh và so với mô tả; người dùng đánh giá lại Đúng/Sai.

Mô hình kết quả, ý nghĩa các trạng thái: [README.md](README.md). Dữ liệu đầu vào và danh sách cấu hình bỏ qua:
[01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md). Nhóm tên (dùng chung danh sách từ cho phép khi kiểm chính tả): [03-kiem-tra-ten.md](03-kiem-tra-ten.md).
Thao tác vận hành kiểm tra hình ảnh: [../image-check/README.md](../image-check/README.md). Thêm/sửa quy tắc:
[06-mo-rong-quy-tac.md](06-mo-rong-quy-tac.md). Mỗi mục có mã quy tắc trong tiêu đề và dòng "Mục đích:" chép nguyên văn
từ danh mục quy tắc.

## Mục lục

**A.** [Dữ liệu và thứ tự](#1-dữ-liệu-và-thứ-tự) · [D1](#2-d1-desc_present-desc-d1) · [D2](#3-d2-desc_cover_inside-desc-d2) · [D3](#4-d3-desc_spelling-desc-d3)
**B.** [Luồng nghiệp vụ](#5-luồng-nghiệp-vụ) · [Chọn sản phẩm](#6-chọn-sản-phẩm) · [Hướng dẫn chấm](#7-hướng-dẫn-chấm) · [Kết quả AI](#8-kết-quả-ai-và-nhập-kết-quả) · [Lỗi thời](#9-kết-quả-lỗi-thời) · [Trạng thái](#10-trạng-thái-người-dùng-thấy-image-desc) · [Đúng/Sai](#11-đánh-giá-đúngsai)

---

# A. Nhóm mô tả

## 1. Dữ liệu và thứ tự

Dữ liệu dùng: văn bản mô tả của PDP, dòng `Cover:` và `Inside:` trong mô tả, SKU, và `product_configuration` của Odoo.
Mô tả được đọc từ HTML của trang: mỗi khối (đoạn, dòng, mục danh sách) thành một dòng, bỏ dòng rỗng.
`Cover:` / `Inside:` là phần sau dấu `:` của dòng đầu tiên bắt đầu bằng nhãn đó (không phân biệt hoa/thường); không có dòng
đó thì coi là thiếu.

Thứ tự quyết định:

1. Cấu hình thuộc danh sách bỏ qua (xem [03](03-kiem-tra-ten.md#1-tổng-quan)): cả ba mục `SKIPPED`,
   lý do `Skipped – configuration '<cấu hình>' is not audited`.
2. Còn lại chạy ba mục. **Sản phẩm không có trong Odoo**: D1 và D3 vẫn chạy; D2 `SKIPPED`.

Quy tắc nằm trong cơ sở dữ liệu của app ([01, mục 6](01-du-lieu-dau-vao.md#6-quy-tắc-trong-cơ-sở-dữ-liệu)):

| Khóa | Nơi lưu | Ý nghĩa | Giá trị hiện tại |
|---|---|---|---|
| `min_paragraph_words` | tham số chung `thresholds` | số từ tối thiểu của đoạn mô tả (D1) | 12 |
| `cover_inside: exempt` | hồ sơ loại sản phẩm, phần mô tả | thẻ đơn không bao giờ có Cover/Inside (không báo) | Ornament Card, Nesting Card, Playpop Card, Moments Card, Lovepop Press Card |
| `cover_inside: old_exempt` | hồ sơ, phần mô tả | cấu hình mà thẻ SKU cũ được miễn | Lovepop Card |
| `cover_inside: front` | hồ sơ, phần mô tả | cấu hình dùng một dòng `Front:` thay Cover/Inside | Loooooong Card |
| `cover_inside: required` | hồ sơ, phần mô tả | cấu hình khác bắt buộc Cover/Inside | (không có) |
| `description_words` | tham số chung `spelling` | từ đúng mà từ điển không biết (D3, không phân biệt hoa/thường) | danh sách từ |
| `old_sku_max` | tham số chung `thresholds` | ngưỡng SKU cũ, chung với nhóm giá | 5000 |

Hồ sơ không ghi phần mô tả, hoặc ghi `cover_inside: auto`, thì để quy tắc "thẻ đơn" ở D2 quyết định.

## 2. D1 `desc_present` (DESC-D1)

Mục đích: Mô tả phải có một đoạn mô tả sản phẩm thực sự đủ số từ tối thiểu, không chỉ dòng Size, Quantity, Cover hay Inside.

Duyệt từng dòng mô tả:

1. Dòng bắt đầu bằng `Description:` kết thúc "vùng thông số": bỏ nhãn đó, phần còn lại của dòng vẫn được xét.
2. Dòng bắt đầu bằng `Size:`, `Quantity:` hoặc `Dimensions:` mở vùng thông số: **mọi dòng từ đó cho đến khi gặp
   `Description:` đều không tính**.
3. Dòng bắt đầu bằng `Cover:`, `Inside:` hoặc `Front:` không tính.
4. Dòng đầu tiên còn lại có **từ 12 từ trở lên** (`min_paragraph_words`) là đoạn mô tả.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| có đoạn mô tả | `PASS` | – |
| mô tả hoàn toàn rỗng | `MANUAL` | `No description text at all` |
| có chữ nhưng không đoạn nào đủ dài | `MANUAL` | `No product description paragraph – only short lines (size, quantity, list of items, Cover/Inside)` |

Câu quy tắc: `A product description paragraph (≥ 12 words) besides Size / Quantity / Cover / Inside`.

Quyết định của Vi (2026-11-27): pack/bundle mà mô tả chỉ có danh sách "Included in …" vẫn `MANUAL`. Câu hỏi mở: pack có cần
đoạn mô tả không?

Ví dụ (minh họa): mô tả chỉ có `Size:` và `Quantity:` (LP5809) → `MANUAL`; mô tả
`Cover: … Inside: … Description: Introducing Plushpop – a greeting card that opens to reveal a 3D pop-up plush character! …`
→ `PASS`.

## 3. D2 `desc_cover_inside` (DESC-D2)

Mục đích: Thẻ đơn phải có dòng Cover và Inside trong mô tả (Loooooong Card dùng dòng Front); thiếu thì chuyển người kiểm, không bao giờ lỗi.

Dòng `Front:` là chữ in trên thẻ. Thiếu = `MANUAL` (Vi 2026-11-27), không `FAIL`.

**Thứ tự quyết định:**

| # | Điều kiện | Trạng thái | Lý do |
|---|---|---|---|
| 1 | không có bản ghi Odoo | `SKIPPED` | `Not in Odoo export – configuration unknown` |
| 2 | hồ sơ ghi `cover_inside: front`: thiếu dòng `Front:` | `MANUAL` | `No 'Front:' line in the description` |
| 2' | hồ sơ ghi `cover_inside: front`: có `Front:` | `PASS` | – |
| 3 | hồ sơ ghi `cover_inside: exempt` | `SKIPPED` | `<cấu hình>: Cover/Inside lines not used for this product line` |
| 4 | không phải thẻ đơn | `SKIPPED` | `Not a single card (<cấu hình>)` |
| 5 | hồ sơ ghi `cover_inside: old_exempt` và SKU cũ | `SKIPPED` | `Older card (SKU number ≤ 5000): cover described in prose` |
| 6 | thiếu Cover và/hoặc Inside | `MANUAL` | `No 'Cover:' and no 'Inside:' line in the description`, hoặc `No 'Cover:' line in the description`, hoặc `No 'Inside:' line in the description` |
| 7 | có cả hai | `PASS` | – |

- **Thẻ đơn**: cấu hình có tên kết thúc bằng `Card` và **không** chứa `Sentiment`, `Pack`, `Bundle` (nên bộ Sentiment,
  pack, bundle `SKIPPED`); hồ sơ ghi `cover_inside: required` luôn là thẻ đơn; ghi `cover_inside: exempt` thì không.
- **SKU cũ**: số đầu tiên trong SKU (`LP4283` → 4283) nhỏ hơn hoặc bằng `old_sku_max` (5000); lớn hơn là **SKU mới**. SKU không có số
  thì không được miễn. Lý do (Vi 2026-11-27): thẻ cũ mô tả bìa bằng văn xuôi, thẻ mới hầu hết có dòng Cover/Inside — "đời cũ thì
  không cần, đời mới thì báo". Chỉ `Lovepop Card` được miễn; các thẻ đơn khác báo bất kể tuổi.
- Dòng có nhãn nhưng nội dung rỗng tính là thiếu; `Cover: Blank` tính là có.
- Giá trị hiển thị: với `Front:` là `Front: <nội dung hoặc –>`; ở bước 6–7 là `Cover: <…> · Inside: <…>`.
- Câu quy tắc: `Single cards show 'Cover:' and 'Inside:' lines in the description (missing = MANUAL, Vi 2026-11-27)`;
  với Front: `<cấu hình>: a 'Front:' line with the text on the card (missing = MANUAL, Vi 2026-11-27)`.

Ví dụ (minh họa):

| Cấu hình | SKU | Mô tả | D2 |
|---|---|---|---|
| `Lovepop Card` | `LP4283` | văn xuôi, không Cover/Inside | `SKIPPED` |
| `Lovepop Card` | `LP9338` | như trên | `MANUAL` |
| `Suncatcher Card` | `LP2000` | như trên | `MANUAL` |
| `Plushpop Card` | bất kỳ | có `Cover:`, thiếu `Inside:` | `MANUAL`: `No 'Inside:' line in the description` |
| `Lovepop & Sentiment Card`, `Lovepop Card Pack`, `Bouquet` | bất kỳ | – | `SKIPPED` |
| `Loooooong Card` | bất kỳ | có `Front: Merry Christmas` | `PASS` |

Ghi chú (không phải quy tắc): sau các quyết định trên, số `MANUAL` D2 trên toàn catalog tập trung ở Lovepop Card, Suncatcher Card, Mini Bouquet Card và Loooooong Card. Số cụ thể đổi theo dữ liệu từng thời điểm; muốn con số mới nhất thì xem Bảng điều khiển hoặc xuất Excel.

## 4. D3 `desc_spelling` (DESC-D3)

Mục đích: Gợi ý từ nghi sai chính tả trong mô tả; chỉ kiểm từ viết thường hoặc viết hoa toàn bộ dài, bỏ qua tên riêng; chỉ báo người kiểm.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| bộ kiểm tra chính tả không có | `SKIPPED` | `Spell checker not available` |
| có từ nghi sai | `MANUAL` | `Possible typo: 'A', 'B', …` |
| không có từ nghi | `PASS` | – |

Dùng từ điển tiếng Anh như N5. Từ được chấp nhận thêm: hai danh sách `description_words` và `brand_words` của tham số chung
`spelling`, và các từ trong tên bản quyền của **toàn bộ** sản phẩm Odoo. Quy tắc, theo thứ tự cho mỗi từ:

1. Bỏ URL (`http://…`, `https://…`, `www.…`); nháy cong coi là nháy thẳng.
2. Từ có gạch nối **bỏ qua** (chơi chữ, từ ghép: `Purr-fect`, `sci-fi`); số không phải từ.
3. Bỏ đuôi rút gọn (`n't`, `'s`, `'re`, `'ve`, `'ll`, `'d`, `'m`, `'t`).
4. Bỏ qua từ: dưới 3 ký tự; còn dấu nháy; có ba ký tự giống nhau liền nhau (`SOOOOO`, kéo dài cố ý); có ký tự ngoài ASCII;
   thuộc whitelist hoặc tên bản quyền.
5. Chỉ kiểm tra từ **viết thường toàn bộ**, hoặc **viết hoa toàn bộ dài từ 4 ký tự** (chữ trên thẻ như `MIDLY`). Từ viết
   hoa chữ đầu (tên riêng) **không** kiểm tra.
6. Từ không có trong từ điển → nghi sai.

Có nghi vấn → `MANUAL`: `Possible typo: 'A', 'B', …`; tối đa 8 từ theo thứ tự xuất hiện, nếu nhiều hơn thêm ` (+<số> more)`.
Không có → `PASS`. Câu quy tắc: `English dictionary + whitelist; capitalised names are not checked`.

Ví dụ: `Hope your season is merry, bright, and only MIDLY unhinged. A wonderful scenerio.` → `MANUAL` với `MIDLY`, `scenerio`.
Câu có `isn't`, `purr-fect`, `SOOOOOO`, `pinecones` (whitelist), `Grinch` (bản quyền), URL → `PASS`.

Từ đúng bị báo thì thêm (chữ thường) vào `description_words`.

---

# B. Hình ảnh so với mô tả (`image_desc`)

## 5. Luồng nghiệp vụ

Mục `image_desc` (`Image vs description`) kiểm tra ảnh trên PDP có khớp tiêu đề, mô tả, Cover/Inside và cấu hình hay không.
**Ứng dụng không gọi dịch vụ AI trả phí**: Claude Code tự xem ảnh trong một phiên làm việc theo yêu cầu của người dùng, nên
chạy theo từng collection. Ảnh chỉ lấy qua HTTPS từ `cdn.shopify.com`, tối đa 15 MB mỗi ảnh.

| Bước | Ai | Việc |
|---|---|---|
| 1. Chọn sản phẩm | ứng dụng | lấy các sản phẩm của collection cần kiểm tra (mục 6) |
| 2. Chuẩn bị | ứng dụng | tải ảnh của các sản phẩm đó và gom văn bản mô tả để AI đọc |
| 3. Chấm | Claude Code (`/check-images <collection>`) | xem ảnh, so với mô tả theo hướng dẫn chấm (mục 7), viết kết quả |
| 4. Nhập kết quả | ứng dụng | kiểm tra file kết quả; hợp lệ thì lưu, giao diện hiện ngay |
| 5. Đánh giá | người dùng | bấm Đúng/Sai cho từng nhận xét của AI (mục 11) |
| 6. Cập nhật | ứng dụng | ảnh hoặc mô tả đổi thì kết quả cũ bị coi là lỗi thời (mục 9) |

Báo cáo của lệnh cho người dùng: số lượng `PASS`/`FAIL`/`MANUAL`, danh sách `FAIL` và các `MANUAL` đáng chú ý
(SKU, thấy gì so với mô tả nói gì).

## 6. Chọn sản phẩm

Một lô lấy sản phẩm của một collection (tùy chọn kèm các collection con "bubble", mỗi sản phẩm một lần), theo thứ tự trang.
Mỗi sản phẩm rơi vào nhánh đầu tiên đúng:

| Thứ tự | Điều kiện | Kết quả |
|---|---|---|
| 1 | sản phẩm đã đánh dấu **Done** (và chưa mở lại) | không vào lô |
| 2 | cấu hình thuộc danh sách bỏ qua | không vào lô |
| 3 | đã có kết quả và nội dung chưa đổi, trừ khi người dùng chọn kiểm tra lại | không vào lô |
| 4 | không có ảnh | không vào lô |
| – | còn lại (chưa kiểm tra, hoặc nội dung đã đổi) | vào lô |

Người dùng có thể giới hạn theo danh sách sản phẩm, theo số lượng, và chỉ lấy hoặc loại bỏ bộ Sentiment (cấu hình có chứa
`Sentiment`). Ảnh được tải với độ rộng 600 px (Vi 2026-11-30, giảm chi phí khi AI xem ảnh); 1024 px chỉ dùng khi chữ quá nhỏ.
Ảnh giống hệt nhau giữa các sản phẩm được đánh dấu để AI chỉ xem một lần.

Dữ liệu AI nhận cho mỗi sản phẩm: handle, SKU, tiêu đề, cấu hình Odoo (`Not in Odoo` nếu không có), loại sản phẩm,
mô tả, Cover, Inside, dòng `Front:` (với Loooooong Card), có nút `Personalize (+$5)` hay không (tức sản phẩm có slide-out
note; chưa biết nếu chưa đọc trang), và các ảnh.

## 7. Hướng dẫn chấm

Quy tắc chấm nằm trong tài liệu hướng dẫn chấm của dự án (mục "What to check" và "Grading") và lời nhắc kèm theo cho người chấm; đọc hai tài liệu đó để có nguyên văn. Tóm tắt:

AI chấm **sáu nhận xét** cho mỗi sản phẩm:

| Nhận xét | Kiểm tra gì |
|---|---|
| `product_type_match` (Product type) | loại sản phẩm trong ảnh đúng với mô tả/cấu hình (plush hay giấy, loại bouquet, ornament kim loại hay giấy, vòng hoa, centerpiece, phần phát sáng) |
| `subject_match` (Subject) | nhân vật/con vật/vật thể chính đúng với mô tả và tiêu đề |
| `cover_text_match` (Cover text) | chữ trên bìa khớp `Cover:` (`Blank` = không chữ); Loooooong Card so với dòng `Front:` |
| `inside_text_match` (Inside text) | chữ bên trong (nếu thấy) khớp `Inside:` |
| `feature_claims` (Feature claims) | tính năng nêu trong mô tả hợp lý trong ảnh (đèn, nhạc, plush tháo được, slide-out note, mở rộng 2 feet/18 inches) |
| `wrong_images` (Wrong images) | không ảnh nào rõ ràng thuộc sản phẩm khác |

Mỗi nhận xét: `PASS` (rõ ràng nhất quán), `FAIL` (sai rõ: nêu thấy gì so với nói gì), `MANUAL` (không chắc: chữ nhỏ/mờ, vật
thể mơ hồ, hoặc một chi tiết cụ thể khác với mô tả). Nguyên tắc: ưu tiên `MANUAL` hơn đoán; không bao giờ `PASS` kèm lời chú "nhỏ";
không bịa điều ảnh cho thấy. Kết quả chung (`overall`) = nhận xét tệ nhất (`FAIL` > `MANUAL` > `PASS`). Nhận xét không `PASS` phải có
lý do; kết quả chung không `PASS` phải có một câu tóm tắt cho giao diện. Chỉ là gợi ý cho người duyệt, không diễn đạt như
chắc chắn khi chữ khó đọc.

**Slide-out note** (Vi, 2026-11-26): đó là tờ giấy trắng cắm trong thẻ, có tab kéo tròn hình tim ở mép dưới; PDP hiện
`Personalize (+$5)` đúng khi sản phẩm có nó. Khi mô tả nói có slide-out note, `feature_claims` chấm:

| Điều kiện | Chấm |
|---|---|
| thấy note/tab trong ảnh, **hoặc** PDP có nút Personalize | `PASS` |
| PDP không có nút Personalize và không ảnh nào thấy note | `FAIL` |
| chưa biết PDP có nút Personalize không (chưa đọc trang) và không thấy trong ảnh | `MANUAL` |
| sản phẩm là pack, không thấy note, PDP không có nút | `MANUAL` (`Pack: slide-out note claimed, not visible; pack pages have no Personalize option (rule for packs pending)`) |

Câu hỏi mở (Vi chưa quyết): pack không bao giờ hiện nút Personalize — bỏ quy tắc này cho pack, hay bắt phải có ảnh chụp note?

Quan sát chỉ ghi lại, không chấm: có huy hiệu "Plush is removable" ở ảnh đầu không (`removable_badge`), cỡ Loooooong
(`2 feet` / `18 inches` / chưa rõ), loại ornament thấy được (`metal` / `slicegami` / `classic` / `unknown`).

**Rà soát nhất quán** sau mỗi lô (ghi trong notes): chi tiết cụ thể trong mô tả khác ảnh → `MANUAL`, không `PASS`; trích sai chữ, mô tả
của sản phẩm khác, ảnh của sản phẩm khác → `FAIL`.

## 8. Kết quả AI và nhập kết quả

Mỗi sản phẩm có: kết quả chung, sáu nhận xét (trạng thái + lý do), phần quan sát, một câu tóm tắt; cùng thông tin của lô (collection, thời điểm
chấm, tên bộ chấm). Mẫu nội dung file kết quả nằm trong tài liệu hướng dẫn chấm của dự án.

**Nhập kết quả là tất cả hoặc không gì cả**: một lỗi ở bất kỳ sản phẩm hay file nào thì không lưu gì và người dùng nhận danh sách mọi lỗi.
Các lỗi bị từ chối:

| Lỗi | Thông báo |
|---|---|
| sản phẩm không có trong dữ liệu | `unknown handle` |
| một sản phẩm xuất hiện hai lần trong cùng file | `handle listed twice` |
| thiếu hoặc thừa nhận xét | `missing check(s) […]`, `unknown check(s) […]` |
| trạng thái ngoài `PASS`/`FAIL`/`MANUAL` | `<nhận xét>.status must be one of PASS, FAIL, MANUAL` |
| nhận xét không `PASS` mà thiếu lý do | `<nhận xét> is <trạng thái> without a reason` |
| kết quả chung không phải `PASS`/`FAIL`/`MANUAL` | `overall must be one of PASS, FAIL, MANUAL` |
| kết quả chung khác nhận xét tệ nhất (chỉ báo khi đủ sáu nhận xét hợp lệ) | `overall is <x> but the checks give <y>` |
| sản phẩm không có phần nhận xét | `'checks' missing` |
| mục kết quả không phải một đối tượng | `not an object` |
| quan sát ngoài ba loại ở mục 7 | `observations may only hold removable_badge, loooooong_size, ornament_type_seen` |
| kết quả chung không `PASS` mà thiếu tóm tắt | `summary is required when overall is not PASS` |

Mỗi lỗi bắt đầu bằng `results[<số thứ tự>] (<handle>): `; tiêu đề chung `results.json has problems, nothing was imported:`. Riêng file không có danh sách `results` thì chỉ báo một lỗi cả file: `results.json must be an object with a 'results' list`. Nhập
lại cùng sản phẩm thì ghi đè kết quả cũ (an toàn khi nhập lại file đang lớn dần); đánh giá Đúng/Sai đã có được giữ.
Chỉ đọc được file kết quả nằm trong thư mục làm việc của lô ảnh. Sau khi nhập, người dùng thấy số lượng `PASS`/`FAIL`/`MANUAL`
đã nhập và danh sách sản phẩm không `PASS`.

**Phiên bản hướng dẫn chấm**: mỗi kết quả ghi hướng dẫn chấm nào đã dùng. Mã đổi khi nội
dung hướng dẫn đổi, nên độ chính xác (mục 11) được tính riêng cho từng phiên bản. Sửa hướng dẫn chấm phải tăng phiên bản.

## 9. Kết quả lỗi thời

Kết quả ghi lại nội dung của sản phẩm lúc chấm, gồm: tiêu đề, mô tả, Cover, Inside, danh sách URL ảnh và cấu hình
Odoo. Khi bất kỳ thứ nào trong đó đổi (kể cả đổi một ảnh), kết quả cũ **lỗi thời**: dòng `image_desc` quay về `PENDING` và sản phẩm
vào lại lô kế tiếp. Quét lại mà nội dung không đổi thì kết quả vẫn hợp lệ. Kết quả không ghi nội dung đã chấm thì không bao giờ lỗi thời.

## 10. Trạng thái người dùng thấy (IMAGE-DESC)

Mục đích: Ảnh trên PDP phải khớp tiêu đề, mô tả, Cover, Inside và cấu hình; Claude Code chấm theo từng collection rồi người dùng đánh giá Đúng hoặc Sai.

Dòng `image_desc` luôn có câu quy tắc `Images match the title, description, Cover/Inside and configuration (docs/IMAGE_DESC_CHECK.md)`. Đoạn "(docs/IMAGE_DESC_CHECK.md)" là một phần chữ app đang hiển thị nên được trích nguyên văn; đổi hay bỏ nó là quyết định của chủ đặc tả và phải sửa đồng thời ở app và ở đây.

| # | Điều kiện | Trạng thái | Lý do hiển thị |
|---|---|---|---|
| 1 | cấu hình thuộc danh sách bỏ qua | `SKIPPED` | `Skipped – configuration '<cấu hình>' is not audited` |
| 2 | chưa chấm lần nào | `PENDING` | `Not checked yet – ask Claude Code: /check-images <collection>` |
| 3 | đã chấm nhưng nội dung đổi từ đó | `PENDING` | `Images or text changed since the image check on <YYYY-MM-DD> (was <trạng thái cũ>) – ask Claude Code: /check-images <collection>` |
| 4 | còn lại | `PASS` / `FAIL` / `MANUAL` đã lưu | câu tóm tắt của AI; mở rộng thấy sáu nhận xét và phần quan sát |

Sản phẩm không có trong Odoo vẫn được chấm (cấu hình ghi là `Not in Odoo`).

## 11. Đánh giá Đúng/Sai

Người duyệt đánh dấu từng nhận xét trong sáu nhận xét của AI là **Đúng** (correct) hoặc **Sai** (incorrect), kèm ghi chú tùy chọn;
bỏ đánh dấu được.

- Phản hồi gắn với **kết quả hiện tại** của sản phẩm. Khi sản phẩm được chấm lại (kết quả mới), danh sách phản hồi hiển thị bắt đầu
  rỗng; phản hồi cũ vẫn được giữ và vẫn tính vào phiên bản hướng dẫn chấm cũ.
- Không đánh giá được sản phẩm chưa từng được chấm hình.
- **Độ chính xác** theo từng phiên bản hướng dẫn chấm: số nhận xét đã đánh giá, số Đúng, số Sai, tỉ lệ Đúng (Đúng / đã đánh giá), và
  chia theo từng nhận xét. Phiên bản không rõ xếp cuối. Mục đích: biết sửa hướng dẫn chấm có làm AI chính xác hơn.
