# Giải thích từng mục cài đặt quy tắc — bản nháp tiếng Việt

Nội dung cho nút **ⓘ** cạnh mỗi ô. Mỗi mục có 5 phần:

- **Một dòng**: hiện khi rê chuột hoặc focus vào ⓘ, và làm gợi ý cố định dưới ô.
- **Dùng để làm gì**, **Ví dụ**, **Nhập sai thì sao**: hiện khi bấm ⓘ.
- **Giá trị hiện tại**: lấy từ dữ liệu thật (giá trị và ghi chú quyết định) lúc hiển thị, không viết cứng ở đây.

Nguồn này dùng chung cho form, trang hướng dẫn và gói "Sao chép cho AI". Duyệt xong mới chép vào `messages/{vi,en}`.

> Quy ước khi viết: câu ngắn, nói theo kết quả người dùng nhìn thấy (PASS / FAIL / Kiểm thủ công / Thiếu tham chiếu), ví dụ lấy từ dữ liệu thật. Không nhắc tên tool cũ hay cách app chạy.
> Mục có dấu ⚠️ = mình chưa chắc ý nghĩa, cần dev xác nhận trước khi dùng.

---

## 1. Ngưỡng

### Mốc SKU cũ (`old_sku_max`, hiện = 5000)
- **Một dòng:** SKU có số nhỏ hơn hoặc bằng mốc này được coi là mẫu cũ.
- **Dùng để làm gì:** Nhiều loại sản phẩm có hai mức giá, cho mẫu cũ và mẫu mới. App nhìn số trong SKU để biết sản phẩm thuộc loại nào, rồi so với đúng mức giá.
- **Ví dụ:** Mốc 5000. Sản phẩm SKU `LP4321` là mẫu cũ, so với giá cũ. Sản phẩm `LP6100` là mẫu mới, so với giá mới.
- **Nhập sai thì sao:** Mốc quá cao (ví dụ 50000) thì gần như mọi sản phẩm bị coi là cũ và so nhầm giá, hàng loạt sản phẩm ra FAIL. Mốc quá thấp thì ngược lại. Bấm "Xem thay đổi" sẽ thấy số sản phẩm đổi kết quả.

### Mốc wreath mới (`wreath_new_min`, hiện = 5000)
- **Một dòng:** Wreath có số SKU từ mốc này trở lên dùng giá wreath mới.
- **Dùng để làm gì:** Chỉ áp dụng cho loại tính giá "Wreath theo đời". Mốc chia wreath thành đời mới và đời cũ, mỗi đời một giá.
- **Ví dụ:** Mốc 5000. Wreath số 5200 dùng giá mới, wreath số 3100 dùng giá cũ.
- **Nhập sai thì sao:** Wreath bị so nhầm đời, giá ra FAIL hàng loạt. Chỉ ảnh hưởng wreath.

### Số từ tối thiểu của đoạn mô tả (`min_paragraph_words`, hiện = 12)
- **Một dòng:** Mô tả phải có ít nhất một đoạn dài từng này từ.
- **Dùng để làm gì:** Phép kiểm D1 bắt những trang mô tả chỉ có vài chữ hoặc chỉ có danh sách thông số.
- **Ví dụ:** Mốc 12. "Pop-up card with a sunflower." (5 từ) là chưa đủ. Một đoạn 15 từ giới thiệu sản phẩm là đạt.
- **Nhập sai thì sao:** Quá cao thì cả mô tả tốt cũng bị báo lỗi. Quá thấp thì mô tả sơ sài vẫn qua.

---

## 2. Từ khoá trong tiêu đề

### Từ khoá ngoại lệ (`title_edge_cases`)
- **Một dòng:** Tiêu đề có từ này thì không chấm giá như bình thường.
- **Dùng để làm gì:** Một số sản phẩm đặc biệt có giá riêng, chưa có trong bảng giá. Khi tiêu đề chứa từ khoá, sản phẩm ra **Kiểm thủ công** hoặc **Thiếu tham chiếu**, kèm lý do bạn ghi, thay vì bị báo FAIL oan.
- **Ví dụ:**
  - "OK Go" → Kiểm thủ công, lý do: "Hợp tác với OK Go, giá riêng".
  - "Gilded Gold" → Thiếu tham chiếu, lý do: "Chưa có giá bản Gilded Gold".
- **Nhập sai thì sao:** Từ khoá quá ngắn hoặc quá phổ biến (ví dụ "Go", "Gold") khiến hàng loạt sản phẩm thoát kiểm giá. Nên dùng cụm từ đủ riêng.
- **Các ô trong một dòng:**
  - *Từ khoá*: chữ cần có trong tiêu đề.
  - *Kết quả*: Kiểm thủ công (cần người xem) hoặc Thiếu tham chiếu (chờ bổ sung giá).
  - *Lý do*: câu hiện cho người kiểm.

---

## 3. Đặt tên

### Bộ mẫu tên dùng chung (`pattern_sets`)
- **Một dòng:** Mẫu tiêu đề dùng chung cho nhiều loại sản phẩm, gọi bằng tên.
- **Dùng để làm gì:** Thay vì chép cùng một mẫu vào hàng chục hồ sơ, ta đặt mẫu ở đây một lần. Hồ sơ chọn "Dùng bộ mẫu: sentiment". Sửa mẫu ở đây thì mọi hồ sơ dùng nó đổi theo.
- **Ký hiệu trong mẫu:**
  - `{name}`: phần tên riêng, chữ gì cũng được.
  - `{n}`: một con số.
  - `{recipient}`: người nhận, phải khớp với Odoo (xem mục Người nhận).
  - `[ ... ]`: phần có hay không đều được.
- **Ví dụ:** Bộ `sentiment` = `{name} Sentiment Set[ for {recipient}]`.
  - "Sunflower Sentiment Set" → khớp.
  - "Sunflower Sentiment Set for Mom" → khớp.
  - "Sunflower Sentiment Card" → không khớp, FAIL.

  Bộ `pack` = `{name} {n}-Pack`: "Rose 12-Pack" khớp.
- **Nhập sai thì sao:** Gõ sai một chữ trong mẫu thì mọi sản phẩm của các hồ sơ dùng bộ đó ra FAIL. Xoá hoặc đổi tên bộ đang có hồ sơ dùng thì app báo lỗi và không cho lưu.

### Từ thương hiệu và ký hiệu (`trademarks`)
- **Một dòng:** Từ thương hiệu phải luôn đi kèm đúng ký hiệu ™ hoặc ®.
- **Dùng để làm gì:** Phép kiểm N3 tìm từ thương hiệu trong tiêu đề và bắt lỗi thiếu hoặc sai ký hiệu.
- **Ví dụ:** "Paperpop" → phải viết "Paperpop®". "Petal Pressed" → "Petal Pressed™".
  - Tiêu đề "Paperpop Rose Card" → FAIL (thiếu ®).
  - "Paperpop™ Rose Card" → FAIL (sai ký hiệu).
- **Nhập sai thì sao:** Ghi sai ký hiệu (™ thay vì ®) thì mọi tiêu đề đang viết đúng lại bị báo FAIL.

### Từ được phép viết thường (`capitalization_whitelist`)
- **Một dòng:** Những từ được phép viết chữ thường trong tiêu đề mà không bị nhắc.
- **Dùng để làm gì:** Tiêu đề thường viết hoa chữ đầu mỗi từ. Từ viết thường bị đánh dấu Kiểm thủ công để người xem lại, trừ các từ nhỏ có sẵn và các từ trong danh sách này.
- **Ví dụ:** Có "inches", "de", "los" thì "Tree 12 inches" và "Dia de los Muertos Card" không bị nhắc.
- **Nhập sai thì sao:** Thêm từ thật ra phải viết hoa thì lỗi viết hoa của từ đó không còn được nhắc nữa. Không làm hỏng gì khác.

---

## 4. Chính tả

### Từ riêng không phải lỗi chính tả (`brand_words`)
- **Một dòng:** Từ đúng nhưng từ điển không biết. Dùng cho cả tiêu đề và mô tả.
- **Dùng để làm gì:** Phép kiểm chính tả (N5 cho tiêu đề, D3 cho mô tả) báo những từ không có trong từ điển. Tên thương hiệu, tên nhân vật, từ lóng của Lovepop thì cho vào đây.
- **Ví dụ:** "Lovepop", "Plushpop", "Grogu", "Galentine".
- **Nhập sai thì sao:** Thêm nhầm một từ sai chính tả (ví dụ "Chirstmas") thì từ sai đó không bao giờ bị báo nữa. Kiểm kỹ chữ trước khi thêm.

### Từ riêng chỉ dùng trong mô tả (`description_words`)
- **Một dòng:** Như danh sách trên nhưng chỉ áp dụng cho phần mô tả.
- **Dùng để làm gì:** Những từ hay gặp trong đoạn mô tả nhưng không nên xuất hiện trong tiêu đề.
- **Ví dụ:** "pinecone", "huggable", "linework".
- **Nhập sai thì sao:** Giống danh sách trên, nhưng chỉ ảnh hưởng phần mô tả.

---

## 5. Người nhận

### Người nhận và các cách viết (`recipients`)
- **Một dòng:** Giá trị người nhận trong Odoo ứng với những chữ nào trong tiêu đề.
- **Dùng để làm gì:** Với Sentiment Set, chữ sau "for" trong tiêu đề phải khớp với người nhận ghi trong Odoo (phép kiểm N6).
- **Ví dụ:** Odoo ghi "Any mom" → chấp nhận "Mom", "Mother".
  - "Rose Sentiment Set for Mother" + Odoo "Any mom" → PASS.
  - "Rose Sentiment Set for Dad" + Odoo "Any mom" → FAIL.
- **Nhập sai thì sao:** Thiếu một cách viết thì tiêu đề đúng bị FAIL. Thêm nhầm chữ của người nhận khác thì tiêu đề sai lại qua.
- **Lưu ý:** Ô "Giá trị Odoo" phải chép y nguyên từ Odoo, kể cả chữ hoa và chữ thường.

### Từ chỉ ngôn ngữ đứng trước (`language_prefixes`)
- **Một dòng:** Từ chỉ ngôn ngữ đứng trước người nhận thì được bỏ qua khi so.
- **Ví dụ:** Có "Spanish" thì "Sentiment Set for Spanish Mom" được hiểu là "for Mom".
- **Nhập sai thì sao:** Thêm một từ không phải ngôn ngữ (ví dụ "Best") thì "for Best Mom" bị cắt thành "for Mom", có thể cho qua tiêu đề lẽ ra phải xem lại.

---

## 6. Mùa vụ (dùng cho trang Season, không ảnh hưởng PASS/FAIL)

> "Xem thay đổi" sẽ ghi 0 sản phẩm đổi kết quả. Không có nghĩa là không ảnh hưởng: nhóm này quyết định trang Season hiện gì. Dùng nút "Thử" để xem trước.

### Số ngày nhìn trước (`lookahead_days`, hiện = 90)
- **Một dòng:** Trang Season hiện các dịp lễ trong ngần này ngày tới.
- **Ví dụ:** 90 → hôm nay 02/12 thì thấy các dịp đến khoảng đầu tháng 3.
- **Nhập sai thì sao:** Quá ngắn thì phát hiện collection mùa thiếu sản phẩm quá muộn. Quá dài thì trang dài, khó tập trung.

### Tuổi tối đa của danh sách sản phẩm trong collection (`membership_max_age_hours`, hiện = 24)
- **Một dòng:** Danh sách sản phẩm của collection cũ hơn ngần này giờ thì được tải lại.
- **Ví dụ:** 24 → mỗi ngày tải lại tối đa một lần.
- **Nhập sai thì sao:** Quá nhỏ thì tải lại liên tục, chậm và dễ bị trang web chặn. Quá lớn thì trang Season dùng dữ liệu cũ.

### Tuổi tối đa của lịch ngày lễ (`calendar_max_age_days`, hiện = 7)
- **Một dòng:** Lịch ngày lễ cũ hơn ngần này ngày thì được tải lại.
- **Nhập sai thì sao:** Tương tự mục trên. Ngày lễ ít khi đổi nên 7 ngày là hợp lý.

### Dịp lễ (`occasions`) — mỗi dòng một dịp
- **Một dòng:** Mỗi dịp lễ: ngày diễn ra và collection nào thuộc về nó.
- **Dùng để làm gì:** Trang Season cần biết hai điều: dịp lễ rơi vào ngày nào, và trên web collection nào là collection của dịp đó. Từ đó app tìm sản phẩm có dịp này trong Odoo nhưng chưa nằm trong collection nào của mùa.
- **Các ô trong một dòng:**
  - *Tên dịp*: chép y nguyên giá trị dịp trong Odoo, kể cả dấu nháy cong (`Mother’s Day`).
  - *Lấy ngày từ* (app thử lần lượt từ trên xuống):
    - Lịch Google: tên ngày lễ trên lịch Google, ví dụ "Thanksgiving Day".
    - Lịch Do Thái (Hebcal): ví dụ "Chanukah".
    - Lịch Singapore: ví dụ "Chinese New Year".
    - Ngày cố định: `12-25` (tháng-ngày).
    - Khoảng ngày: `12-26` đến `01-01`.
    - Quy tắc: `4th thu nov` = thứ Năm thứ tư của tháng 11.
  - *Từ khoá collection*: collection có từ này trong đường dẫn hoặc tên thì thuộc dịp này. So nguyên từ, chấp nhận số nhiều có "s". Ví dụ "christmas" khớp `funny-christmas-cards`, không khớp `christmastime`.
  - *Từ khoá loại trừ*: collection có từ này thì không thuộc dịp, kể cả khi khớp từ khoá ở trên. Ví dụ "christmas-in-july" để collection Giáng sinh tháng 7 không bị tính vào Giáng sinh.
- **Ví dụ đầy đủ:** Christmas: ngày cố định `12-25`. Từ khoá: christmas, xmas, holiday, ornament. Loại trừ: christmas-in-july.
- **Nhập sai thì sao:**
  - Từ khoá quá chung (ví dụ "card") → mọi collection bị coi là của dịp này.
  - Tên dịp lệch một ký tự so với Odoo → dịp không bắt được sản phẩm nào.
  - Ngày viết sai dạng → app báo dịp không có ngày.
- **Thứ tự dòng:** ⚠️ Thứ tự ảnh hưởng kết quả mùa. Không đổi thứ tự nếu không chắc.

### Dịp không phải mùa lễ (`excluded`)
- **Một dòng:** Giá trị dịp trong Odoo không phải mùa lễ, app biết nhưng bỏ qua.
- **Ví dụ:** "Birthday", "Thank You", "Sympathy", "Not Set".
- **Dùng để làm gì:** Để app không báo các giá trị này là "giá trị Odoo mới chưa xử lý".
- **Nhập sai thì sao:** Cho một dịp lễ thật vào đây thì app báo lỗi (dịp vừa là mùa vừa bị loại). Thiếu một giá trị thì nó hiện ở danh sách giá trị Odoo mới.

---

## 7. Collection con (bubble)

### Danh sách bubble theo trang cha (`parents`)
- **Một dòng:** Các collection con (bubble) của một trang collection, dùng khi app không tự đọc được từ web.
- **Dùng để làm gì:** Trang như "Pop-up Christmas Cards" có hàng bubble dẫn sang collection con (Religious, Funny, Disney…). App kiểm cả các trang con này. Bình thường app tự đọc bubble trên web; danh sách này dự phòng, và **cái web hiển thị luôn được ưu tiên**.
- **Ví dụ:** Trang cha `pop-up-christmas-cards` → `funny-christmas-cards` (nhãn "Funny"), `disney-christmas-cards` (nhãn "Disney").
- **Nhập sai thì sao:**
  - Gõ sai đường dẫn (handle) → app không tìm thấy collection đó, không báo gì.
  - Trùng một bubble trong cùng trang cha → app báo lỗi.
  - Dùng nút "Thử" để kiểm handle có tồn tại không.
- **Các ô:**
  - *Trang cha*: đường dẫn collection, phần sau `/collections/`.
  - *Handle*: đường dẫn trang con.
  - *Nhãn*: chữ hiện trên bubble, có thể để trống.

---

## 8. Cột Odoo (cài đặt kỹ thuật, chỉ đổi khi file xuất Odoo đổi tên cột)

### Ánh xạ cột (`columns`)
- **Một dòng:** Cột nào trong file xuất từ Odoo chứa thông tin nào.
- **Dùng để làm gì:** Khi nạp file xuất từ Odoo, app tìm thông tin theo tên cột. Bảng này nói: "SKU nằm ở cột `default_code`", "Cấu hình sản phẩm nằm ở cột `x_taxonomy_product_line`".
- **Ví dụ:** Thông tin *SKU* ← cột `default_code`. Thông tin *Mã dòng* ← cột `id`.
- **Nhập sai thì sao:**
  - Thiếu cột bắt buộc (mã dòng, cột thành phần bundle) → app không cho lưu, vì lần nạp sau sẽ hỏng.
  - Gõ sai tên cột SKU → mọi dòng bị bỏ qua.
  - Gõ sai tên cột khác → thông tin đó luôn rỗng.

  "Xem thay đổi" không thấy được điều này. Dùng nút "Thử" với file xuất gần nhất.
- **Khi nào cần sửa:** Chỉ khi Odoo đổi tên cột trong file xuất. Bình thường không đụng tới.

---

## 9. Hồ sơ loại sản phẩm (các ô chính)

### Cấu hình
- **Một dòng:** Tên loại sản phẩm, chép y nguyên giá trị "Product Configuration" trong Odoo.
- **Nhập sai thì sao:** Lệch một ký tự là hồ sơ không áp dụng cho sản phẩm nào, và các sản phẩm đó ra Thiếu tham chiếu.

### Có audit
- **Một dòng:** Tắt thì app bỏ qua loại sản phẩm này, mọi mục ra "Bỏ qua".
- **Ví dụ:** Loại không bán lẻ trên web, hoặc chưa muốn kiểm.

### Cách tính giá ⚠️ (tên hiển thị sẽ đổi sang lời thường, chờ duyệt)
| Cách | Lời giải thích | Ví dụ |
|---|---|---|
| Giá cố định | Một giá bản thường, một giá bản có bản quyền | Bookmark Card: thường 15 |
| Theo loại phụ | Giá tuỳ loại phụ của sản phẩm | Plushpop Card: standard / removable |
| Wreath theo đời | Giá wreath mới hoặc cũ theo số SKU (xem mục Ngưỡng) | Wreath số 5200 → giá mới |
| Nhiều giá chấp nhận | Vài mức giá đều được chấp nhận | — |
| Giá phổ biến của nhóm | Không có giá cố định, lấy giá nhiều sản phẩm cùng loại dùng nhất | — |
| Theo cỡ pack | Mỗi cỡ pack một giá | 6-Pack, 12-Pack |
| Theo từ khoá biến thể | Giá theo từ trong tên biến thể | Advent Calendar |
| Pack / bundle | Pack có trong danh sách thì dùng giá ghi sẵn, không có thì lấy giá phổ biến | Assorted Pack |

### Giá bản thường / bản có bản quyền (non-license / license)
- **Một dòng:** Bản có bản quyền là sản phẩm hợp tác thương hiệu (ví dụ Disney, Star Wars), thường có giá khác.
- **Các lựa chọn của ô giá:**
  - *Một giá*: gõ số.
  - *Giá cũ / mới*: hai số, chọn theo mốc SKU cũ.
  - *Không bán*: loại này không có bản đó.
  - *Chưa xác nhận*: lẽ ra có giá nhưng chưa ai chốt. Sản phẩm ra Thiếu tham chiếu.

### Bán một món
- **Một dòng:** Bật thì sản phẩm có số lượng trong Odoo lớn hơn 1 được coi là pack đặc biệt và ra Kiểm thủ công.

### Biến thể theo tên (nâng cao)
- **Một dòng:** Tiêu đề có từ này thì dùng giá riêng.
- **Ví dụ:** "Gilded Gold" → giá bản Gilded Gold.

### Giá thủ công (nâng cao)
- **Một dòng:** Giá cao hơn quy tắc nhưng có thể hợp lệ → ra Kiểm thủ công thay vì FAIL.
- **Ví dụ:** Bản thường 18, ghi chú "bản giới hạn mùa lễ".

### Quy tắc tên
- **Một dòng:** Tiêu đề phải khớp mẫu nào.
- **Ba lựa chọn:**
  - *Mẫu riêng*: gõ mẫu cho riêng loại này, ví dụ `{name} Petal Pressed™ Bookmark Card`.
  - *Dùng bộ mẫu chung*: chọn một bộ ở mục Đặt tên, ví dụ `sentiment`.
  - *Không kiểm tên*: mọi tiêu đề đều qua.

### Dòng Cover / Inside
- **Một dòng:** Mô tả có cần các dòng "Cover:" và "Inside:" không (phép kiểm D2).
- **Lựa chọn** ⚠️ (tên sẽ đổi sang lời thường, chờ duyệt):
  - *Tự xác định*: app tự quyết theo loại sản phẩm. Mặc định, đa số hồ sơ dùng.
  - *Không cần*: loại này không cần hai dòng đó.
  - *Không cần với mẫu cũ*: chỉ miễn cho SKU cũ.
  - *Chỉ cần Front*: cần dòng "Front:".
  - *Bắt buộc*: luôn phải có.

---

## Câu hỏi cho người duyệt
1. Ví dụ dùng sản phẩm minh hoạ có được không, hay phải lấy SKU/giá thật từ dữ liệu lúc hiển thị? (Đề xuất: phần "Giá trị hiện tại" lấy dữ liệu thật; ví dụ minh hoạ viết tay, ghi rõ "ví dụ".)
2. Các mục ⚠️ cần dev xác nhận ý nghĩa: thứ tự dòng dịp lễ, nghĩa chính xác của "Chỉ cần Front" và "Không cần với mẫu cũ".
3. Tên hiển thị mới cho cách tính giá và Cover/Inside: duyệt ở bản đề xuất giao diện của phase.
