# 06. Mở rộng quy tắc: đổi dữ liệu quy tắc, đặc tả mục kiểm tra mới, nguyên tắc chung

Tài liệu này dành cho người quyết định nghiệp vụ và người viết đặc tả. Nó nói quy tắc nào do file nào điều khiển, cách mô tả một mục kiểm tra mới để lập trình viên làm theo, các nguyên tắc mọi quy tắc phải giữ, và quy trình ghi nhận quyết định. Xem thêm: [README.md](README.md), [01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md), [02-kiem-tra-gia.md](02-kiem-tra-gia.md), [03-kiem-tra-ten.md](03-kiem-tra-ten.md), [04-kiem-tra-mo-ta-va-hinh-anh.md](04-kiem-tra-mo-ta-va-hinh-anh.md), [05-ket-qua-review-va-done.md](05-ket-qua-review-va-done.md).

## 1. Đổi dữ liệu quy tắc (không cần lập trình)

Phần lớn quy tắc là cấu hình trong các file quy tắc. Sửa file là đổi hành vi; không cần sửa chương trình.

Hiện các file quy tắc là **bản sao nguyên văn từ công cụ Python**. Việc giữ chúng không bị sửa chỉ do một bước kiểm tra của lập trình viên bảo vệ (bước này báo lỗi khi file khác bản gốc); **app khi chạy không chặn việc sửa** và không so với bản Python nào. Ai sửa file thì sửa có hiệu lực ngay (xem mục 5 về việc ai là chủ của các file).

| Muốn đổi | File quy tắc và tham số |
|---|---|
| Giá chuẩn của một cấu hình sản phẩm (có/không license) | `rules/retail_prices.yaml`, mục `configurations`, từng cấu hình, `prices` (`non_license`, `license`). Giá để trống nghĩa là "chưa có phiên bản đó": sản phẩm như vậy ra `NO_REFERENCE` |
| Giá phụ thuộc tuổi SKU | cùng chỗ, giá dạng `old` / `new`; ngưỡng tuổi ở mục dưới |
| Giá theo biến thể, theo cỡ gói, theo từ khoá biến thể; cấu hình không có giá cố định (so với giá phổ biến cùng nhóm) hoặc không audit | `rules/retail_prices.yaml`, các khoá của cấu hình đó (`variants`, `by_pack_size`, `fixed_by_pack_size`, `by_variant_keyword`, `method`) |
| Giá cao hơn chuẩn nhưng có thể hợp lệ (ra `MANUAL` thay vì `FAIL`) | `rules/retail_prices.yaml`, `manual_prices` của cấu hình, kèm lý do |
| Từ khoá tiêu đề cho giá khác, hoặc buộc xem tay | `rules/retail_prices.yaml`: `title_variants` (theo cấu hình), `title_edge_cases` (mọi cấu hình; mặc định `MANUAL`, có thể đặt `NO_REFERENCE`) |
| Giá của gói (pack) và bó thẻ + hoa | `rules/bundle_prices.yaml`: `packs`, `card_bouquet_bundles` |
| Ngưỡng SKU "cũ" và ngưỡng vòng hoa mới | `config/settings.yaml`: `old_sku_max`, `wreath_new_min` |
| Mẫu tên được chấp nhận của một cấu hình; cấu hình luôn đạt hoặc không audit tên | `rules/naming_rules.yaml`, `configurations`, từng cấu hình: `patterns`, hoặc `rule: pass_all` / `rule: skip` |
| Từ cần ký hiệu thương hiệu (™/®) | `rules/naming_rules.yaml`: `trademarks` |
| Từ được phép khi kiểm tra chính tả tên | `rules/naming_rules.yaml`: `spellcheck_whitelist` (danh sách này cũng được dùng khi kiểm tra chính tả mô tả) |
| Từ được phép viết hoa lạ trong tên | `rules/naming_rules.yaml`: `capitalization_whitelist` |
| Từ được phép khi kiểm tra chính tả mô tả | `rules/description_rules.yaml`: `spell_whitelist` |
| Cách gọi người nhận chấp nhận sau "Sentiment Set for …" | `config/recipient_aliases.yaml`: `recipients` (theo giá trị người nhận trong Odoo), `language_prefixes` |
| Dòng bắt buộc trong mô tả: số từ tối thiểu của đoạn mô tả, cấu hình không dùng Cover/Inside, cấu hình cũ được miễn, cấu hình dùng dòng `Front:`, cấu hình khác phải có Cover/Inside | `rules/description_rules.yaml`: `min_paragraph_words`, `cover_inside_exempt`, `cover_inside_old_exempt`, `front_required`, `cover_inside_extra` |
| Cấu hình sản phẩm không audit | sáu cấu hình cố định trong chương trình (`Subscription Pack`, `Service-Other`, `Service-SAS`, `Unassigned`, `Other (Do Not Use)`, `Not Applicable`); đổi danh sách này là thay đổi chương trình, cần quyết định. Với từng nhóm riêng còn có `method: skip` (giá) và `rule: skip` (tên) |
| Dịp lễ: cách tính ngày, từ khoá nhận collection, thời hạn làm mới | `config/seasons.yaml` |
| Danh sách collection con (bubble) nhập tay | `config/collection_children.yaml` |
| Tên cột trong file Odoo | `config/odoo_columns.yaml` |

Hành vi khi sửa file quy tắc:
- Có hiệu lực ngay ở lần kiểm tra kế tiếp, không cần khởi động lại.
- Kết quả đã có không tự đổi: phải kiểm tra lại collection. Sản phẩm đang Done không được kiểm tra lại, muốn theo quy tắc mới thì bỏ Done (xem [05](05-ket-qua-review-va-done.md)).
- File sai cú pháp hay có khoá lạ thì mọi lần kiểm tra bị chặn và báo đúng file, đúng khoá bị lỗi. Khoá viết sai không bị bỏ qua âm thầm.
- Cấu hình sản phẩm chưa có trong file giá hoặc file tên thì kết quả là `NO_REFERENCE` ("cần cung cấp"), không phải `FAIL`. Cấu hình mới thường cần bổ sung ở cả giá, tên và (nếu là thẻ đơn) mô tả.

## 2. Đặc tả một mục kiểm tra MỚI

Mỗi mục mới phải được mô tả theo mẫu dưới đây, để lập trình viên làm đúng mà không đoán. Điền hết các dòng; chỗ chưa rõ ghi "chưa rõ, hỏi <ai>" và quy tắc tạm là `MANUAL`.

| Mục | Điền gì |
|---|---|
| Tên và mã mục | tên hiển thị (tiếng Anh, ngắn); mã dạng chữ thường có tiền tố của nhóm (`price_…`, `name_…`, `desc_…`); thuộc nhóm nào. Mã không đổi về sau |
| Mục đích | lỗi gì trên trang sản phẩm mà mục này bắt; ai bị ảnh hưởng nếu bỏ sót |
| Dữ liệu dùng | từng thông tin cần, lấy từ site hay Odoo, trường nào; dữ liệu có thể thiếu thì sao |
| Phạm vi | áp dụng cho cấu hình nào; cấu hình nào `SKIPPED`; có tính cho sản phẩm Flash Sale, sản phẩm không có trong Odoo, sản phẩm nhiều biến thể không |
| Điều kiện theo thứ tự | danh sách đánh số, kiểm tra từ trên xuống, điều kiện đầu tiên đúng thì dừng. Mỗi điều kiện nói rõ so sánh gì với gì, phân biệt hoa thường, dấu nháy, làm tròn |
| Kết quả từng trường hợp | bảng: trường hợp → trạng thái → lý do (đúng từng chữ, tiếng Anh) → giá trị hiển thị ở cột "On site" → nội dung cột "Rule" |
| Căn cứ | thông tin phụ ghi kèm để người duyệt hiểu vì sao (nếu có) |
| Cấu hình | giá trị nào lấy từ file quy tắc (tên file, khoá, ý nghĩa, mặc định khi vắng) |
| Ví dụ | tối thiểu một ví dụ cho mỗi trạng thái có thể ra: dữ liệu vào và kết quả mong đợi |
| Ảnh hưởng | số mục kiểm tra tăng lên; các số đếm, Excel, màn hình duyệt dùng mục này ra sao; có cần thêm vào danh sách nội dung theo dõi của Done không (thường là không) |
| Người quyết định | ai chốt quy tắc, ngày nào, nguồn (tin nhắn, tài liệu) |

Ví dụ rút gọn (mẫu minh hoạ, không phải quy tắc có thật):

- Mục đích: tiêu đề không được kết thúc bằng dấu chấm.
- Dữ liệu: tiêu đề trên site.
- Điều kiện: (1) cấu hình không audit → `SKIPPED`; (2) tiêu đề (đã bỏ khoảng trắng hai đầu) kết thúc bằng `.` → `FAIL`; (3) còn lại → `PASS`.
- Kết quả: `FAIL`, lý do `Title ends with a period`, On site = tiêu đề, Rule = "No trailing period".

## 3. Nguyên tắc mọi quy tắc phải giữ

1. Loại sản phẩm và cấu hình lấy từ Odoo, không đoán từ tiêu đề. Từ khoá trong tiêu đề chỉ dùng cho các ngoại lệ đã được quyết định (`title_variants`, `title_edge_cases`) hoặc để so với những gì Odoo nói.
2. Mỗi trạng thái giữ nguyên nghĩa: `PASS` đạt; `FAIL` sai so với quy tắc đã biết; `MANUAL` cần người xem; `NO_REFERENCE` thiếu quy tắc hoặc giá chuẩn, cần người cung cấp; `SKIPPED` không áp dụng; `PENDING` chưa kiểm tra. Không dùng trạng thái cho nghĩa khác.
3. Không chắc thì `MANUAL`, không đoán là `PASS` hay `FAIL`. Thiếu quy tắc thì `NO_REFERENCE` và nói rõ thiếu gì ("please provide").
4. Sản phẩm Flash Sale: các mục giá là `SKIPPED` ("Flash Sale – price not checked"), vì giá Flash Sale không có trong Odoo. Chưa biết nhãn Flash Sale mà giá lệch thì kết quả giá chuyển thành `MANUAL` kèm ghi chú chưa biết nhãn.
5. Cấu hình không audit thì mọi mục là `SKIPPED` ("Not audited"), và sản phẩm không tính vào so sánh giá cùng nhóm hay tên trùng.
6. Sản phẩm không có trong Odoo thì không biết cấu hình: các mục cần Odoo là `SKIPPED` hoặc `MANUAL` kèm lý do "Not in Odoo export".
7. Mã mục kiểm tra không bao giờ đổi tên hay đổi nghĩa. Kết quả, bản duyệt và Done cũ gắn với mã đó.
8. Lý do hiển thị cho người duyệt viết bằng tiếng Anh, rõ điều gì sai và so với cái gì (ví dụ `Odoo original price $26, rule $21`).
9. Người đã duyệt và Done là việc của người, không bị kiểm tra lại xoá (xem [05](05-ket-qua-review-va-done.md)).
10. Giữ cùng hành vi với công cụ Python cho tới khi chủ dự án quyết định khác; độ lệch cố ý phải được ghi lại (mục 4).

## 4. Quy trình thay đổi quy tắc

1. Quyết định nghiệp vụ được ghi lại bằng chữ: ai quyết định, ngày nào, nội dung, lý do và nguồn. Nơi ghi: danh sách quyết định lệch so với công cụ Python của dự án khi nó khác Python.
2. Đặc tả trong thư mục `docs/spec/` được cập nhật trong cùng thay đổi với hành vi mới: một thay đổi quy tắc không có đặc tả đi kèm là chưa xong.
3. Với đổi dữ liệu quy tắc (mục 1): ghi dòng ngày và người đổi vào lịch sử thay đổi của đặc tả, sau đó kiểm tra lại các collection bị ảnh hưởng và xem số FAIL/MANUAL/NO_REFERENCE có đổi như dự kiến.
4. Với mục kiểm tra mới hoặc đổi lý do/trạng thái của mục cũ (mục 2): lập trình viên làm theo đặc tả; người quyết định nghiệm thu bằng các ví dụ trong đặc tả.
5. Sản phẩm đang Done giữ kết quả cũ; ghi rõ trong quyết định nếu cần mở lại chúng.

## 5. Câu hỏi nghiệp vụ còn mở

Hiện các file quy tắc là bản sao từ công cụ Python và vẫn đang được giữ nguyên bản gốc; sửa file có hiệu lực ngay ở lần kiểm tra kế tiếp. Khi chủ dự án quyết định sửa quy tắc trong app mới, lập trình viên sẽ cập nhật bộ kiểm thử đối chiếu cho khớp. Cần chủ dự án quyết định:

- Sau khi chuyển hẳn sang app mới, ai là chủ của các file quy tắc (Vi, nhóm vận hành, hay lập trình viên) và file nào là bản gốc?
- Khi bản gốc là file trong app mới, quy trình sửa và duyệt thay đổi quy tắc là gì (ai sửa, ai duyệt, cách thông báo)?
- Thay đổi quy tắc làm đổi kết quả của hàng loạt sản phẩm: có cần so sánh trước/sau và xin xác nhận trước khi áp dụng không?
