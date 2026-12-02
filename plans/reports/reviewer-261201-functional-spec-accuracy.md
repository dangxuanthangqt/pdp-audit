# Review: độ chính xác của đặc tả nghiệp vụ `docs/spec/*` so với app

Ngày: 2026-12-01. Phạm vi: README + 01..06. Đối chiếu: `lib/checks/**`, `lib/matching`, `lib/rules`, `lib/signoff`, `lib/views`, `lib/image-check`, `lib/season`, `lib/export`, `lib/fetch`, `lib/scan`, `worker/jobs`, `rules/*.yaml`, `config/*.yaml`. Không chạy test (không đổi code).

Kết luận chung: đặc tả rất sát code. Hầu hết bảng quyết định, câu thông báo, ví dụ (đã lần theo code từng ví dụ giá, tên, mô tả) đều đúng. Còn 4 chỗ stated sai (critical), 8 chỗ thiếu/không chính xác (warning), một số gợi ý.

Quy ước trong báo cáo: "Code" = nơi developer kiểm chứng. "Thay bằng" = văn bản Vietnamese đề xuất, không có tên hàm.

---

## Critical (nêu sai hành vi / tham số)

### C1. 06 mục 5 "Câu hỏi nghiệp vụ còn mở" – khẳng định chương trình chặn sửa file quy tắc
- Spec nói: "chương trình kiểm tra chúng khớp nguyên văn với bản gốc, nên sửa ở đây sẽ bị báo khác bản gốc".
- App thực tế: khi chạy, app không so file quy tắc với bản Python nào cả; sửa file có hiệu lực ngay ở lần kiểm tra kế (đúng như 06 mục 1 và 01 mục 6.2 nói). Chỉ có một bài test tự động của developer (`tests/unit/rules/rule-files-load.test.ts`, so sha256 với `copied-files-sha256.json`) sẽ đỏ khi file YAML đổi. Đó là việc của developer, không phải hành vi của app, và mâu thuẫn với 06 mục 1.
- Thay bằng: "Hiện các file quy tắc là bản sao từ công cụ Python và vẫn đang được giữ nguyên bản gốc; sửa file có hiệu lực ngay ở lần kiểm tra kế tiếp. Khi chủ dự án quyết định sửa quy tắc trong app mới, developer sẽ cập nhật bộ kiểm thử đối chiếu cho khớp. Cần chủ dự án quyết định:" (giữ ba gạch đầu dòng sau). Bỏ chi tiết test.

### C2. 05 mục 8, gạch đầu dòng cuối – Part B "được kiểm tra đủ ... hình ảnh ... bằng lần làm mới dịp lễ"
- Spec nói: "Sản phẩm Part B vẫn được kiểm tra đủ 17 mục và hình ảnh như mọi sản phẩm khác, bằng lần làm mới dịp lễ."
- App thực tế: làm mới dịp lễ chỉ chạy 17 mục tự động (giá, tên, mô tả) cho sản phẩm Part B. Không chấm ảnh. Kiểm tra ảnh chỉ chạy qua lô theo một collection (`/check-images <collection>`); sản phẩm Part B nằm ngoài mọi collection của dịp nên không vào lô của dịp đó. Dòng `image_desc` của chúng hiện `PENDING` cho tới khi được chấm qua một collection khác chứa nó. Code: `lib/season/refresh-season.ts` (chỉ gọi `checkProducts`), `lib/image-check/select.ts` (chọn theo collection).
- Thay bằng: "Lần làm mới dịp lễ kiểm tra đủ 17 mục tự động (giá, tên, mô tả) cho sản phẩm Part B. Kiểm tra ảnh không nằm trong lần làm mới này: dòng ảnh của sản phẩm Part B ở trạng thái `PENDING` cho tới khi sản phẩm được chấm ảnh qua một collection chứa nó."

### C3. 02 mục 4, dòng 4 – phạm vi cờ `single_item`
- Spec nói: cấu hình đánh dấu `single_item` là "thiệp, bó hoa... bán một món".
- App thực tế: `single_item` chỉ gắn cho các cấu hình thẻ/đơn lẻ: Lovepop Card, Suncatcher Card, Loooooong Card, HeartFelt Charm Card, Bookmark Card, Mini Bouquet Card, Money Holder, Removable Sculpture Card, Tri-Fold Card, PopPal Card, Paperpop Card, Lovepop Press Card, Moments Card, Playpop Card. Các cấu hình bó hoa (Bouquet, Glitter, Suncatcher, Luxe, Light-Up, Flower Bud) KHÔNG có cờ; Plushpop Card, Light & Music Card, Ornament Card, Nesting Card cũng không. Bó hoa bán gói 3 vì thế không ra `MANUAL` "Edge case" mà đi tiếp so giá một món. Code: `rules/retail_prices.yaml`, `lib/checks/price/main-price.ts`.
- Thay bằng: "Cấu hình đánh dấu `single_item` (các loại thẻ bán một món như Lovepop Card, Suncatcher Card, Money Holder, Paperpop Card...; không gồm bó hoa, Plushpop Card, Light & Music Card, Ornament Card, Nesting Card) mà `lp_unit_sku` lớn hơn 1 thì ..." Danh sách đầy đủ để ở file quy tắc, không cần chép hết.

### C4. 01 mục 2.4 – số lần thử lại khi lỗi tạm thời
- Spec nói: "Lỗi tạm thời (5xx, mạng): thử lại tối đa 5 lần với thời gian chờ tăng dần".
- App thực tế: tổng 5 lần gọi (1 lần đầu + 4 lần thử lại); sau đó báo `Giving up on <url> after 5 attempts (<lỗi>)`. Thời gian chờ giữa các lần: 2, 4, 8, 16 giây (tối đa 60). Code: `lib/fetch/polite-client.ts` (`maxRetries = 4`).
- Thay bằng: "Lỗi tạm thời (5xx, lỗi mạng): thử tối đa 5 lần gọi tổng cộng (1 lần đầu và 4 lần thử lại), chờ tăng dần 2, 4, 8, 16 giây; vẫn lỗi thì báo `Giving up on <địa chỉ> after 5 attempts (<lỗi>)`."

---

## Warning (không chính xác / thiếu quy tắc)

### W1. 02 mục 6.4 – câu thông báo Advent "ambiguous" thiếu đuôi
- Spec: `Advent type ambiguous: <danh sách>`. App: `Advent type ambiguous: <danh sách> in title` (danh sách dạng `12_day, suncatcher`). Code: `lib/checks/price/variant.ts` `adventKind`.
- Thay bằng: "Nhiều loại: `MANUAL`, `Advent type ambiguous: <danh sách> in title` (danh sách ví dụ `12_day, suncatcher`)."

### W2. 03 mục 3.3, ví dụ Stickerpop thiếu phần "Other accepted forms"
- Spec ví dụ `Stickerpop™ Monarch Butterfly` ra `Stickerpop titles should start with 'Stickerpop™:', but this one starts with 'Stickerpop™'`.
- App: cấu hình Stickerpop có hai mẫu nên câu còn nối thêm `. Other accepted forms: '<mẫu kia với # = 3>'` (ví dụ `'Stickerpop™: … (Assorted 3-Pack)'`, mẫu nào được coi là "giống nhất" thì mẫu còn lại hiện ở đây). Code: `lib/checks/naming/pattern-explain.ts`.
- Thay bằng: thêm đuôi vào ô kết quả: `... but this one starts with 'Stickerpop™'. Other accepted forms: 'Stickerpop™: … (Assorted 3-Pack)'` (hoặc đổi sang ví dụ của cấu hình chỉ có một mẫu).

### W3. 01 mục 2.4 – thông báo khi dừng vì 429 thiếu đoạn cuối
- Spec trích `... every try during the block makes it last longer.`
- App thêm `(last page tried: <đường dẫn trang>)` vào cuối khi dừng (`lib/fetch/polite-client.ts`). Các lần gọi sau đó (trong cùng job) dùng câu không có đoạn này.
- Thay bằng: thêm một dòng: "Câu thông báo khi dừng ngay lần chặn đầu còn kèm `(last page tried: <đường dẫn trang>)` ở cuối."

### W4. 05 mục 8 / README – thiếu quy tắc xác định collection của một dịp (Part A) và lịch dịp
Spec chỉ định nghĩa Part B, nhưng Part B phụ thuộc "không thuộc collection Part A nào" mà Part A không được mô tả ở đâu (README chỉ dẫn tới `docs/business-rules/SEASONS.md`). App áp các quy tắc sau (`lib/season/seasons.ts`, `lib/season/refresh-season.ts`, `config/seasons.yaml`):
- Collection thuộc một dịp khi một từ khóa của dịp là một từ nguyên (hoặc cụm từ nối bằng gạch ngang) trong handle hoặc tiêu đề; cho phép thêm "s" (ornament = ornaments); không phân biệt hoa thường, dấu nháy bị bỏ. Collection khớp một từ khóa loại trừ (`exclude_keywords`, ví dụ `christmas-in-july` với Christmas, `lunar-new-year` với New Year) thì không thuộc dịp.
- Chỉ tính collection đang được trang chủ giới thiệu (nếu đã đọc trang chủ lần nào); cộng thêm mọi collection con (bubble) của collection đã khớp, dù tên là gì (Vi 2026-11-27).
- Dịp xuất hiện trên bảng điều khiển khi bắt đầu trong 90 ngày tới (`lookahead_days`); lịch ngày lễ được lấy lại sau 7 ngày; danh sách sản phẩm của collection cũ hơn 24 giờ thì được đọc lại trước khi tính Part B; danh sách collection trên trang chủ cũ hơn 24 giờ thì đọc lại.
- Các dịp không theo mùa (Birthday, Any time, Love, Anniversary, Thank You...) không bao giờ được gợi ý.
- Part B chỉ gồm dịp là giá trị dịp trong Odoo; `Christmas in July` chỉ có collection, không có Part B (đã ghi trong `config/seasons.yaml`, chưa có trong spec).
- Thay bằng: thêm một mục "Quy tắc dịp lễ (Part A)" vào 05 hoặc một file spec mới `07-mua-vu.md` với các ý trên, kèm bảng dịp, nguồn ngày, từ khóa hiện tại (có thể chỉ liệt kê và dẫn `config/seasons.yaml`).

### W5. 01 mục 2.3 và 05 mục 1 – điều kiện mở trang sản phẩm khi làm mới dịp lễ
- Spec: mở trang sản phẩm cho sản phẩm "chưa biết" Flash Sale "mà có kết quả giá `FAIL`/`MANUAL`" / "mục giá đang `FAIL` hoặc `MANUAL`".
- App: điều kiện là BẤT KỲ trong năm mục giá (kể cả `price_signals`, `odoo_msrp`, `odoo_compare_at`) ở `FAIL` hoặc `MANUAL`, dù mục đó không bao giờ bị hạ cấp vì Flash Sale. Sản phẩm chỉ `NO_REFERENCE` thì không mở. Code: `lib/season/refresh-season.ts` (`res.some(...)` trên toàn bộ kết quả giá).
- Thay bằng: "...chỉ mở trang sản phẩm cho sản phẩm còn 'chưa biết' Flash Sale mà có ít nhất một trong năm mục giá đang `FAIL` hoặc `MANUAL` (kể cả `price_signals` hoặc `odoo_msrp`, những mục không bị đổi theo Flash Sale)."

### W6. README mục 5 – lỗi Odoo "làm việc kiểm tra dừng": không áp dụng cho mọi job; "kiểm tra lại" có điều kiện
- Spec: "Lỗi Odoo (...) làm việc kiểm tra dừng với `ODOO PROBLEM: …`."
- App: đúng với quét, kiểm tra lại, làm mới mùa vụ. Làm mới catalog và chuẩn bị lô ảnh thì KHÔNG dừng: catalog vẫn hoàn tất và báo `ODOO PROBLEM: …` trong kết quả; lô ảnh chạy tiếp với dữ liệu Odoo đã nạp trước đó và báo cùng dòng. Ngoài ra "kiểm tra lại" chỉ chạy cho collection đã quét; chưa quét thì báo `Collection '<handle>' has not been scanned yet. Run: scan -c <handle>`. Code: `worker/jobs/scan.ts`, `catalog.ts`, `image-prepare.ts`.
- Thay bằng: "Quét, kiểm tra lại và làm mới mùa vụ: nếu thiếu file Odoo, thiếu cột hoặc file hỏng thì dừng với `ODOO PROBLEM: …`. Làm mới catalog và chuẩn bị lô ảnh không dừng vì lỗi Odoo; chỉ báo `ODOO PROBLEM: …` và dùng dữ liệu Odoo đã nạp trước đó. Kiểm tra lại chỉ dùng được cho collection đã quét: `Collection '<handle>' has not been scanned yet. Run: scan -c <handle>`."

### W7. 05 mục 5 – chuyển Flash Sale từ "chưa biết" sang "không" cũng mở lại Done
- Spec liệt kê Flash Sale `on/off` là thay đổi, nhưng không nói trạng thái "chưa biết" (null) đổi thành "không" (đã đọc trang, không có huy hiệu) cũng được coi là đổi. App: `null` khác `false` nên sản phẩm Done lúc chưa đọc trang sản phẩm (ví dụ chỉ có trong catalog) sẽ bị mở lại ở lần quét đọc trang sản phẩm đầu tiên, với dòng `Flash Sale off`. Code: `lib/signoff/snapshot.ts`, `diff.ts`.
- Thay bằng (mục "Quy tắc", sau điểm 1): "Tình trạng Flash Sale 'chưa biết' (chưa đọc trang sản phẩm) khác với 'không có'. Sản phẩm đánh dấu Done khi chưa đọc trang sản phẩm sẽ bị mở lại ở lần quét đầu tiên đọc được trang, với dòng `Flash Sale off` (hoặc `Flash Sale on`)."

### W8. 01 mục 7 và 02 mục 7 – kết quả khi chưa có danh sách; ràng buộc cỡ gói
- 01 bảng "Khi chưa có danh sách": `price` = `MANUAL` `Catalog index missing – ...`. Đúng với cấu hình `mode` và gói/bundle chạy so nhóm thuần. Nhưng với cấu hình `pack` không có giá cố định (so nhóm để tham khảo) kết quả là `NO_REFERENCE` với `reason` = `No fixed price on file for <...>; compared to peer mode: Catalog index missing – run 'refresh-catalog' to compare with peer prices`. Bó hoa/bundle không rõ thành phần (`Bundle components unknown; ...`) cũng đi theo nhánh so nhóm thuần (`MANUAL`).
- 02 mục 7 cuối: "Chỉ cấu hình `method: mode` còn một ràng buộc: cần xác định được cỡ gói". Thực tế cả `method: pack` cũng cần cỡ gói và ra `MANUAL` `Pack size not identifiable (...)` hoặc `Pack size unclear: ...` (đã đúng ở 02 mục 6.7); câu này dễ hiểu sai là pack không cần.
- Thay bằng 02 mục 7: "Cả cấu hình `mode` lẫn `pack` đều cần xác định được cỡ gói (mục 6.3); không xác định được thì `MANUAL` với câu ở mục 6.3." Thay bằng 01 mục 7 bảng: thêm một dòng "`price` của gói/bundle chưa có giá cố định | `NO_REFERENCE`, `No fixed price on file for <...>; compared to peer mode: Catalog index missing – run 'refresh-catalog' to compare with peer prices`".

---

## Suggestion (nhỏ / làm rõ / dọn)

### S1. Chi tiết cài đặt còn sót trong spec (cần bỏ hoặc nói bằng ngôn ngữ nghiệp vụ)
- 04 mục 8: tên file `results.json`, thư mục `ai-queue/`, mã `prompt_version` / dạng `v<số>-<mã>` -> nói "file kết quả chấm" và "thư mục làm việc của lô ảnh", "phiên bản hướng dẫn chấm". Câu thông báo `results.json has problems, nothing was imported:` là chữ người dùng thấy, giữ nguyên.
- 04 mục 8 và 04 mục 7: đường dẫn `docs/image-check/IMAGE_DESC_CHECK.md`, `IMAGE_CHECK_NOTES.md`, mục "results.json schema".
- 04 mục 9 và 05 mục 6: "dấu vân tay nội dung" và "kết quả chuyển từ công cụ Python" (chuyện chuyển dữ liệu, không phải quy tắc) -> bỏ câu về Python.
- 01 mục 2.4: `docs/business-rules/PROGRESS.md`; 01 mục 6.2: "trang `rules`"; 01 mục 3.1: "trang Sources" (tên màn hình, chấp nhận được nhưng cần thống nhất); 01 mục 7: "khác Python".
- 06 mục 4: đường dẫn `docs/decisions/python-deviations.md`; 06 mục 3.10 "cùng hành vi với công cụ Python" (đúng, giữ nhưng không cần dẫn file).
- 02 mục 2, 02 mục 7 nhắc cột/biến `site_value`, `rule_text`, `basis`: README đã định nghĩa các thành phần này bằng tên tiếng Việt kèm mã, nên 02 nên dùng "giá trị trên web" và "quy tắc áp dụng".
- Không có tên hàm, bảng DB hay đường dẫn code trong 02/03/05 ngoài các mục trên.

### S2. Thông báo hiển thị có đường dẫn tài liệu, spec lệch nhau giữa hai nơi
- 04 mục 10 trích `Images match the title, description, Cover/Inside and configuration (docs/IMAGE_DESC_CHECK.md)` (đúng với app). 05 mục 8 trích quy tắc `season_gap` là `Odoo occasion is this season, but the product is in none of its collections` còn app hiển thị thêm ` (docs/SEASONS.md)` ở cuối (`lib/views/product-view.ts`). Hai chỗ trích không cùng kiểu.
- Đề xuất: quyết định bỏ phần "(docs/...)" khỏi chữ hiển thị ở cả hai (đổi trong app và spec cùng lúc); hiện tại sửa 05 mục 8 thêm ` (docs/SEASONS.md)` cho đúng.

### S3. 05 mục 5 – nhãn trường Odoo trong danh sách thay đổi là tên dữ liệu nội bộ
- Spec ví dụ `Odoo recipient: – → Dad` (đúng). Các trường khác hiện đúng tên khóa: `Odoo product_configuration`, `Odoo product_type`, `Odoo license_name`, `Odoo license_brand`, `Odoo unit_count`, `Odoo occasion`, `Odoo front_end_name`, `Odoo retail_price`, `Odoo compare_at_price`, `Odoo original_msrp`, `Odoo components`. Giá trị `components` hiện dạng `[{'sku': 'CP1', 'qty': 2}]`.
- Thay bằng: thêm dòng "Tên trường Odoo trong câu là tên dữ liệu: `product_configuration`, `product_type`, `license_name`, `license_brand`, `unit_count`, `recipient`, `occasion`, `front_end_name`, `retail_price`, `compare_at_price`, `original_msrp`, `components`."

### S4. 05 mục 3, 4 – giới hạn bị bỏ sót
- "Đánh dấu Done nhiều sản phẩm cùng lúc" cũng tối đa 5000 sản phẩm mỗi lần (như duyệt hàng loạt). Ghi chú Done/ghi chú duyệt tối đa 5000 ký tự. Code: `app/api/signoffs/route.ts`, `lib/views/api-boundary.ts`.
- Thay bằng: thêm vào cuối mục 3 và 4: "Đánh dấu Done hàng loạt và ghi chú đều có giới hạn: tối đa 5000 sản phẩm một lần, ghi chú tối đa 5000 ký tự."

### S5. 03 mục 2, 02 mục 6.6 và mục 8 – định nghĩa "Active"
- 01 mục 3.4 định nghĩa "Active trên Online Store" = `Active` và có kênh Online Store. Còn danh sách tên bản quyền (N5, N7, `price_signals`) và tên dịp (Nesting Card) chỉ lọc theo `x_shopify_status` = `Active`, không xét kênh bán. Part B mới dùng cả hai điều kiện. Dễ bị hiểu nhầm là cùng một khái niệm.
- Thay bằng: ghi rõ ở 03 mục 2 và 02 mục 6.6, mục 8: "đang `Active` (chỉ xét trạng thái Shopify, không xét kênh bán)".

### S6. 01 mục 3.3 – hàng ngừng bán có đuôi ` - EOL`
- Spec chỉ ghi đuôi ` - EOL` là có thể xảy ra. Mục N9 `name_odoo` không bỏ đuôi này, nên sản phẩm còn trên web mà tên Odoo có ` - EOL` sẽ `FAIL` với `Odoo: '… - EOL', site: '…' – sync issue?`.
- Thay bằng (03 mục 11): "Tên Odoo có đuôi ` - EOL` không được bỏ khi so sánh; sản phẩm còn bán trên web mà tên Odoo đã ghi ` - EOL` sẽ `FAIL`."

### S7. Dữ liệu chết trong file quy tắc (bẫy khi sửa)
- `rules/bundle_prices.yaml` có mục `Little Blooms (Notecard 5-Pack)` $20 trong `packs`, nhưng Little Blooms là `method: mode` với `fixed_by_pack_size` ở `retail_prices.yaml` nên mục này không bao giờ được dùng. Người sửa giá ở `bundle_prices.yaml` sẽ không thấy tác dụng. 02 mục 7 đúng khi nói giá cố định nằm ở `retail_prices.yaml`; nên thêm cảnh báo.
- Thay bằng (02 mục 12): "Giá cố định của Little Blooms chỉ có hiệu lực khi đặt ở `fixed_by_pack_size` trong `retail_prices.yaml`; mục cùng tên trong `bundle_prices.yaml` hiện không được dùng."

### S8. Số liệu thời điểm trong spec sẽ lạc hậu
- 04 mục 3 ("Số liệu 2026-11-27 ... 167 MANUAL ...") và 02 mục 9.1 ("khoảng 115 Lovepop Card ...") là số đo tại một ngày, không phải quy tắc; không kiểm chứng được từ code và sẽ sai theo thời gian. Đề xuất chuyển vào nhật ký quyết định hoặc ghi rõ "tại ngày ...; không phải quy tắc".

### S9. Điểm nhỏ khác
- 01 mục 2.3, "Chưa biết xảy ra với ... lần quét offline": quét offline không đọc lại trang sản phẩm nhưng giữ nguyên giá trị đã đọc trước đó; sản phẩm chỉ "chưa biết" nếu chưa từng được đọc (câu hiện tại dễ hiểu là quét offline luôn làm thành "chưa biết").
- 04 mục 8 bảng lỗi nhập kết quả chưa có: `overall must be one of PASS, FAIL, MANUAL`, `'checks' missing`, `not an object` và lỗi cả file `results.json must be an object with a 'results' list`. Lỗi `overall is <x> but the checks give <y>` chỉ báo khi đủ sáu nhận xét hợp lệ.
- 05 mục 9, sheet Summary "Image PENDING": app đếm sản phẩm chưa Done có bất kỳ dòng `PENDING` nào (thực tế chỉ dòng ảnh mới có `PENDING`, nên khớp; nên ghi rõ).
- 01 mục 2.3: nếu trang sản phẩm không có khu vực sản phẩm chính thì app tìm huy hiệu trên cả trang (`lib/fetch/html-parse.ts`); spec nói chỉ khu vực chính. Hiếm, ghi chú nếu cần.
- 04 mục 6: ảnh chỉ lấy qua HTTPS từ `cdn.shopify.com`, tối đa 15 MB mỗi ảnh; spec chỉ nói "CDN của Shopify". Ghi thêm nếu muốn đủ.

---

## Đã đúng, đáng giữ

- Toàn bộ quy trình tiền kiểm giá, thứ tự bước 1..7, so sánh theo tuổi SKU, bảng tuổi SKU (kể cả bó VB/PA bỏ thẻ Design Sentiment), Bouquet cũ/mới, Nesting Card, vòng hoa 5000, so nhóm cùng loại (n ≤ 2, hòa, mode) khớp code từng chữ (`lib/checks/price/*`).
- Bốn ví dụ giá (LP2637/LP5001, CP5017, CP16007, LP16500) và các ví dụ tên (N1..N9), mô tả (D1..D3) khớp khi lần theo code; riêng ví dụ Stickerpop xem W2.
- Hạ cấp Flash Sale "chưa biết" (ba mục, nối đuôi, chỉ khi giá khác `retail_price`) khớp (`lib/checks/price/index.ts`).
- Quy trình nạp Odoo, giới hạn file, thông báo lỗi, danh sách cấu hình không audit, độ ưu tiên "không audit → Flash Sale → không có trong Odoo" khớp.
- Mô hình duyệt/Done: danh sách trường theo dõi, câu thay đổi, nhãn "kết quả đã đổi sau khi duyệt", "đã sửa nhưng vẫn FAIL", "đủ điều kiện Done tất cả PASS", tiêu đề xuất Excel khớp.
- 429: 2 req/s, 1,5 giây cho trang danh sách, Retry-After 15..60 giây, một lần thử lại, cache 2 giờ / 1 giờ khớp.
- Số liệu các tham số (`old_sku_max`, `wreath_new_min`, `min_paragraph_words`, danh sách miễn Cover/Inside) khớp với `config/*.yaml` và `rules/*.yaml`.
- Cách ghi chú rõ các câu hỏi mở và quyết định có ngày/người.

---

## Đếm

- Critical: 4 (C1..C4)
- Warning: 8 (W1..W8)
- Suggestion: 9 nhóm (S1..S9)

## Việc cần làm theo thứ tự

1. C2, C3, C1, C4 (sửa câu sai).
2. W4 (viết quy tắc Part A / lịch dịp), W6, W5, W7, W8.
3. W1..W3 (khớp câu thông báo từng chữ).
4. S1..S9.

## Chưa giải quyết

- Có cần chuyển quy tắc Part A thành file spec riêng hay để trong 05? (W4)
- Có muốn bỏ đoạn "(docs/…)" khỏi chữ hiển thị `image_desc` và `season_gap` trong app không (S2): quyết định của chủ spec, đổi ở app và spec cùng lúc.
- Không chạy test và không thử với dữ liệu thật; các số liệu thống kê (167 MANUAL, ~115 FAIL) và danh sách từ whitelist chính tả không đối chiếu được.
