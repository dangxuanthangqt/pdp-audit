# 05. Sau khi kiểm tra: kết quả, trạng thái tổng hợp, duyệt, Done, dòng season_gap, xuất Excel

Phần này nói về những gì xảy ra với kết quả sau khi các nhóm kiểm tra (giá, tên, mô tả) chạy xong, và về những gì người duyệt ghi lại. Mô hình kết quả, các trạng thái và bảng mục kiểm tra nằm trong [README.md](README.md). Dữ liệu đầu vào: [01-du-lieu-dau-vao.md](01-du-lieu-dau-vao.md). Luật từng nhóm: [02](02-kiem-tra-gia.md), [03](03-kiem-tra-ten.md), [04](04-kiem-tra-mo-ta-va-hinh-anh.md). Mở rộng quy tắc: [06-mo-rong-quy-tac.md](06-mo-rong-quy-tac.md).

## 1. Mỗi sản phẩm có một kết quả cho mỗi mục kiểm tra

- Mỗi sản phẩm có đúng một kết quả hiện hành cho mỗi mục kiểm tra tự động (17 mục: 5 giá, 9 tên, 3 mô tả). Kết quả gồm trạng thái, lý do, giá trị trên site, quy tắc áp dụng, căn cứ và thời điểm kiểm tra.
- Kiểm tra lại thay thế kết quả cũ của chính các mục đó. Kết quả của mục khác và của sản phẩm khác giữ nguyên. Nếu chỉ kiểm tra lại một nhóm (giá, tên hoặc mô tả) thì chỉ các mục của nhóm đó bị thay; hai nhóm còn lại giữ kết quả lần trước.
- Mọi sản phẩm của một nhóm trong cùng một lần kiểm tra có cùng thời điểm kiểm tra.
- Kết quả gắn với sản phẩm (handle), không gắn với collection. Sản phẩm rời collection hay biến khỏi site vẫn giữ kết quả cuối cùng.
- Mục chưa từng được kiểm tra hiện là `PENDING` với lý do "Not checked yet – rescan the collection".
- Hai dòng không phải kết quả lưu của 17 mục: dòng hình ảnh `image_desc` (mục 6) và dòng `season_gap` (mục 8) được dựng khi hiển thị.

### Khi nào kiểm tra lại
- Khi quét một collection (có đọc lại site), khi kiểm tra lại một collection đã quét (không đọc site), và khi làm mới một dịp lễ (chỉ các sản phẩm Part B, xem mục 8).
- Không chạy khi quy tắc có lỗi chặn ([06, mục 8](06-mo-rong-quy-tac.md#8-app-kiểm-gì-khi-nạp-quy-tắc)): việc dừng lại và báo lỗi, không kiểm tra theo quy tắc cũ hay thiếu.
- Sản phẩm đang Done không được kiểm tra lại (mục 7). Kết quả của nó đứng yên, kể cả khi quy tắc đã đổi.
- Đổi quy tắc không tự đổi kết quả đã có; phải kiểm tra lại.
- Làm mới dịp lễ: chỉ mở trang sản phẩm để biết nhãn Flash Sale khi chưa biết nhãn đó và có ít nhất một trong năm mục giá đang `FAIL` hoặc `MANUAL` (kể cả `price_signals` hoặc `odoo_msrp`, những mục không bị đổi theo Flash Sale); sau đó kiểm tra lại với nhãn mới. Sản phẩm chỉ có mục giá `NO_REFERENCE` thì không mở trang.

## 2. Trạng thái tổng hợp

Thứ tự nghiêm trọng, xấu nhất trước: `FAIL`, `MANUAL`, `NO_REFERENCE`, `PENDING`, `PASS`, `SKIPPED`.

- Trạng thái của một sản phẩm là trạng thái xấu nhất trong mọi dòng của nó (gồm cả dòng hình ảnh, và dòng season_gap trên trang dịp lễ). Không có dòng nào thì coi là `SKIPPED`. Ví dụ: toàn `PASS` nhưng hình chưa kiểm tra thì sản phẩm là `PENDING`. Giao diện dùng nó để tô viền sản phẩm.
- "Có vấn đề" nghĩa là có ít nhất một dòng `FAIL`, `MANUAL` hoặc `NO_REFERENCE`. `PENDING` không tính là vấn đề.
- Collection không có một trạng thái tổng. Nó được mô tả bằng các số đếm sản phẩm, trong đó sản phẩm Done không bị tính vào số lỗi:

| Số đếm | Nghĩa |
|---|---|
| Tổng | số sản phẩm trong collection |
| Done | số sản phẩm đang Done |
| Có vấn đề | sản phẩm chưa Done có ít nhất một dòng `FAIL`, `MANUAL` hoặc `NO_REFERENCE` |
| FAIL / MANUAL / NO_REFERENCE | số sản phẩm chưa Done có ít nhất một kết quả trạng thái đó |
| Hình chờ kiểm tra | sản phẩm chưa Done có hình chưa kiểm tra hoặc đã cũ (mục 6) |

- Bảng điều khiển: "đã audit" là số sản phẩm có ít nhất một kết quả; FAIL, MANUAL, NO_REFERENCE đếm theo sản phẩm chưa Done; "Needs fix" đếm số dòng đã duyệt `NEEDS_FIX` (đếm dòng duyệt, không đếm sản phẩm); Done đếm số sản phẩm Done.
- Sản phẩm đủ điều kiện "đánh dấu Done tất cả sản phẩm PASS" khi không có dòng `FAIL`/`MANUAL`/`NO_REFERENCE` và không có dòng nào được duyệt `NEEDS_FIX`. Dòng `PENDING` không cản.
- Mặc định trang collection ẩn sản phẩm Done; có lựa chọn "hiện Done". Bộ lọc theo vấn đề, nhóm, mục, trạng thái, trạng thái duyệt, cấu hình, từ khoá SKU/tiêu đề, nguồn niêm yết.

## 3. Duyệt (review)

Người duyệt ghi nhận xét của mình cho từng dòng kiểm tra của từng sản phẩm.

| Lựa chọn | Nghĩa |
|---|---|
| (chưa duyệt) | chưa ai xem, hiển thị `–` |
| `OK` | đã xem, kết quả chấp nhận được |
| `NEEDS_FIX` | cần sửa trên site hoặc trong Odoo |
| `FIXED` | đã sửa |

- Ghi chú tự do đi kèm, dùng độc lập với lựa chọn (có thể chỉ có ghi chú). Ghi chú duyệt và ghi chú Done tối đa 5000 ký tự.
- Duyệt gắn với sản phẩm (theo SKU; không có SKU thì theo handle) và mục kiểm tra, nên một lần duyệt hiện ở mọi collection chứa sản phẩm đó. Duyệt được cả dòng hình ảnh và dòng season_gap.
- Lưu lại thời điểm duyệt. Hệ thống không lưu tên người duyệt.
- Xoá hết lựa chọn và ghi chú (và không đánh dấu quy tắc sai) thì bản ghi duyệt biến mất.
- Duyệt hàng loạt: chọn nhiều dòng, đặt cùng một lựa chọn và/hoặc ghi chú. Bắt buộc có ít nhất một trong hai (muốn xoá thì nói rõ là rỗng); áp dụng cho tất cả dòng hoặc không dòng nào; một dòng sai thì cả yêu cầu bị từ chối. Tối đa 5000 dòng một lần.
- Cờ "quy tắc sai": người duyệt đánh dấu rằng chính quy tắc sai, không phải sản phẩm. Cờ giữ nguyên khi đổi lựa chọn hay ghi chú, và có danh sách riêng các dòng bị đánh dấu để chủ quy tắc xem. Chỉ đặt cho từng dòng, không đặt hàng loạt.

### Khi kết quả tự động đổi
Kiểm tra lại không bao giờ sửa hay xoá bản ghi duyệt. Khi người duyệt đặt lựa chọn, hệ thống nhớ trạng thái tự động lúc đó. Sau này:
- Nếu đã có lựa chọn duyệt và trạng thái tự động hiện tại khác trạng thái đã nhớ: hiện nhãn "kết quả đã đổi sau khi duyệt". Chỉ có ghi chú thì không có nhãn này. Nhãn mất khi người duyệt đặt lại lựa chọn (kể cả cùng giá trị).
- Nếu lựa chọn là `FIXED` mà lần kiểm tra chạy sau khi duyệt vẫn `FAIL`: hiện cảnh báo "đã sửa nhưng vẫn FAIL".
- Sản phẩm Done không được kiểm tra lại, nên không phát sinh các nhãn này cho tới khi nó được mở lại.

## 4. Đánh dấu Done: ý nghĩa

Done nghĩa là "sản phẩm này đã được xem xong, không kiểm tra lại cho tới khi nội dung của nó đổi". Done gắn với sản phẩm (SKU, không có thì handle), không gắn với collection: Done ở collection này là Done ở mọi collection chứa sản phẩm.

Khi đánh dấu Done hệ thống nhớ:
- thời điểm Done và ghi chú ký duyệt (tuỳ chọn);
- ảnh chụp nội dung lúc đó (mục 5), để so sánh về sau và để nói được cái gì đã đổi.

Hệ quả khi đang Done:
- ẩn khỏi trang collection mặc định, vẫn tính trong tổng và trong số "Done";
- không kiểm tra lại khi quét, không tính vào số lỗi;
- không đưa vào lô kiểm tra hình ảnh;
- ghi chú ký duyệt sửa được; "Bỏ Done" xoá hẳn sản phẩm khỏi trạng thái Done (mất ảnh chụp cũ).

Các cách đánh dấu: từng sản phẩm, nhiều sản phẩm cùng lúc, hoặc "đánh dấu Done tất cả sản phẩm PASS" của một collection (điều kiện ở mục 2). Sản phẩm không tồn tại bị bỏ qua và được báo lại. Đánh dấu Done nhiều sản phẩm cùng lúc tối đa 5000 sản phẩm mỗi lần (như duyệt hàng loạt).

## 5. Khi nào sản phẩm Done tự động được mở lại

### Nội dung được theo dõi
Ảnh chụp nội dung gồm các thông tin mà các kiểm tra dùng:

| Nguồn | Thông tin |
|---|---|
| Site | tiêu đề, giá bán, giá so sánh (compare-at), cờ Flash Sale, mô tả, dòng Cover, dòng Inside, danh sách ảnh (thứ tự có nghĩa) |
| Odoo | cấu hình sản phẩm, loại sản phẩm, tên và thương hiệu license, số lượng đơn vị trong gói, người nhận, dịp lễ, tên hiển thị ở front-end, giá bán lẻ, giá gốc (MSRP), giá so sánh, thành phần của bundle (SKU và số lượng) |

Tình trạng Flash Sale "chưa biết" (chưa đọc trang sản phẩm) khác với "không có". Sản phẩm đánh dấu Done khi chưa đọc trang sản phẩm sẽ bị mở lại ở lần quét đầu tiên đọc được trang, với dòng `Flash Sale off` (hoặc `Flash Sale on`).

Thông tin không nằm trong danh sách (ví dụ số biến thể, còn hàng hay không, thẻ tag, dữ liệu metafield, trạng thái Shopify trong Odoo) đổi thì Done không bị mở lại.

### Thời điểm kiểm tra
Việc so sánh chỉ xảy ra khi sản phẩm nằm trong một lần quét collection, kiểm tra lại collection hoặc làm mới dịp lễ. Nội dung site hay Odoo đổi nhưng chưa có lần nào như vậy thì sản phẩm vẫn là Done. Nạp file Odoo mới tự nó chưa mở lại gì; sản phẩm bị mở lại ở lần kiểm tra kế tiếp có chứa nó. Trong một lần kiểm tra, việc so sánh làm trước; sản phẩm vừa mở lại được kiểm tra ngay trong chính lần đó.

### Quy tắc
1. Nếu bất kỳ thông tin theo dõi nào khác lúc Done (so sánh theo giá trị: `19` bằng `19.0`) thì sản phẩm bị mở lại.
2. Mở lại nghĩa là: không còn Done, được kiểm tra lại ngay, hiện lại ở trang collection kèm nhãn "đã đổi từ khi Done" và danh sách thay đổi. Thời điểm Done cũ và ghi chú được giữ cho tới khi đánh dấu Done lại.
3. Danh sách thay đổi, đúng văn bản, trường site trước rồi tới Odoo:

| Thay đổi | Câu hiển thị |
|---|---|
| giá bán, giá so sánh | `price $19 → $24`, `compare-at price $15 → –` |
| Flash Sale | `Flash Sale on` / `Flash Sale off` |
| mô tả, Cover, Inside | `description changed`, `Cover changed`, `Inside changed` |
| ảnh | `2 images replaced`, `N image(s) added`, `N image(s) removed`, `image order changed` |
| tiêu đề | `title '<cũ>' → '<mới>'` (cắt ở 60 ký tự) |
| trường Odoo | `Odoo recipient: – → Dad` (cắt ở 40 ký tự, `–` cho giá trị rỗng); xem nhãn dưới bảng |
| không xác định được | `content changed` |

   Chữ sau `Odoo` trong câu là tên dữ liệu mà app hiển thị nguyên như vậy. Nghĩa nghiệp vụ của từng tên:

| Tên hiện trong câu | Nghĩa |
|---|---|
| `product_configuration` | cấu hình sản phẩm |
| `product_type` | loại sản phẩm |
| `license_name` / `license_brand` | tên bản quyền / thương hiệu bản quyền |
| `unit_count` | số đơn vị trong gói |
| `recipient` | người nhận |
| `occasion` | dịp lễ |
| `front_end_name` | tên hiển thị ở front-end |
| `retail_price` / `compare_at_price` / `original_msrp` | giá bán lẻ / giá so sánh / giá gốc |
| `components` | thành phần của bundle (SKU và số lượng; hiện dạng danh sách, ví dụ `[{'sku': 'CP1', 'qty': 2}]`) |

4. Đánh dấu Done lại sau khi mở lại thì xoá trạng thái "đã mở lại" và chụp lại nội dung mới.
5. Bảng điều khiển có danh sách các sản phẩm đã mở lại, mới nhất trước, kèm thay đổi.
6. Thêm một thông tin vào danh sách theo dõi sẽ làm mọi sản phẩm Done bị mở lại: chỉ làm khi chủ dự án quyết định và có kế hoạch cho các sản phẩm đang Done.

## 6. Kết quả hình ảnh bị "cũ"

Kết quả kiểm tra hình ảnh–mô tả (nhóm riêng, xem [04](04-kiem-tra-mo-ta-va-hinh-anh.md)) nhớ nội dung mà nó đã xem: tiêu đề, mô tả, Cover, Inside, danh sách ảnh và cấu hình sản phẩm. Khi bất kỳ thứ nào trong đó đổi, kết quả cũ không còn đáng tin và dòng hình ảnh quay lại `PENDING` kèm lý do ghi ngày lần kiểm tra trước và trạng thái trước đó. Cấu hình không audit thì dòng hình là `SKIPPED`; chưa kiểm tra bao giờ là `PENDING`. Việc "cũ" tính ngay khi hiển thị, không cần chạy gì. Sản phẩm Done không vào lô kiểm tra hình.

## 7. Tóm tắt vòng đời một sản phẩm

```
chưa kiểm tra (PENDING) → kiểm tra → duyệt (OK / NEEDS_FIX / FIXED, ghi chú)
        ↑                                   │
        │ nội dung Done đổi, ở lần          ▼
        └──── mở lại ◄──────────── Done (không kiểm tra lại) ── Bỏ Done → quay lại kiểm tra
```

## 8. Dòng season_gap (Part B) (SEASON-GAP)

Mục đích: Sản phẩm có dịp lễ này trong Odoo mà không nằm trong collection nào của dịp thì hiện ở Part B để người kiểm xem; dòng không lưu, tự mất khi sản phẩm vào collection.

| Điều kiện | Trạng thái | Lý do |
|---|---|---|
| Sản phẩm thuộc Part B của một dịp (đủ ba điều kiện dưới) | `MANUAL` | `Not yet in any <dịp lễ> collection` |

Dịp lễ lấy từ tham số chung `seasons` (danh sách `occasions`).

Trên trang một dịp lễ, ngoài các collection của dịp đó (Part A) còn có danh sách Part B: sản phẩm có dịp lễ này trong Odoo nhưng không nằm trong collection nào của dịp. Cách nhận biết collection của một dịp (Part A) và lịch dịp ở mục 9.

- Một sản phẩm thuộc Part B khi đủ ba điều kiện: (1) là SKU đang bán trên Online Store trong Odoo, cấu hình thuộc diện audit, có dịp lễ này; (2) đang có trên site theo danh sách toàn bộ sản phẩm mới nhất (sản phẩm bị báo 404 coi như không còn trên site cho tới lần làm mới catalog); (3) không thuộc collection Part A nào. SKU có dịp lễ nhưng không có trên site chỉ được đếm là "không có trên site".
- Mỗi sản phẩm Part B có thêm dòng mục `season_gap` (nhãn "Seasonal collection"): trạng thái luôn `MANUAL`, lý do `Not yet in any <dịp lễ> collection`, quy tắc `Odoo occasion is this season, but the product is in none of its collections`. Bản Python còn ghi thêm " (docs/SEASONS.md)" ở cuối; app bỏ đoạn đó vì người dùng không mở được đường dẫn (quyết định 02/12, [python-deviations.md](../decisions/python-deviations.md) mục 18; cùng việc với câu quy tắc của `image_desc` ở [04, mục 10](04-kiem-tra-mo-ta-va-hinh-anh.md#10-trạng-thái-người-dùng-thấy-image-desc)). Dòng này không lưu như kết quả kiểm tra: nó tự mất khi sản phẩm được đưa vào một collection của dịp.
- Vì `MANUAL` là "có vấn đề", sản phẩm Part B chưa Done luôn có vấn đề cho tới khi vào collection hoặc Done. Có thể duyệt dòng này như dòng khác (trạng thái tự động lúc duyệt là `MANUAL`).
- Lần làm mới dịp lễ kiểm tra đủ 17 mục tự động (giá, tên, mô tả) cho sản phẩm Part B. Kiểm tra ảnh không nằm trong lần làm mới này: dòng ảnh của sản phẩm Part B ở trạng thái `PENDING` cho tới khi sản phẩm được chấm ảnh qua một collection chứa nó.

## 9. Collection của một dịp lễ (Part A) và lịch dịp

Part B phụ thuộc vào việc collection nào được coi là thuộc dịp, nên quy tắc nhận biết nằm ở đây. Danh sách dịp, từ khóa và thời hạn nằm trong tham số chung `seasons` của cơ sở dữ liệu, có lịch sử thay đổi (xem [01, mục 6](01-du-lieu-dau-vao.md#6-quy-tắc-trong-cơ-sở-dữ-liệu)).

**Một collection thuộc dịp khi:**

1. Một từ khóa của dịp là **nguyên một từ** (hoặc cụm từ nối bằng gạch ngang) trong handle hoặc tiêu đề của collection. Không phân biệt hoa thường, dấu nháy bị bỏ (`Mother's Day` thành `mothers-day`), cho phép thêm "s" (`ornament` khớp `ornaments`). Từ khóa nằm giữa một từ dài hơn thì không khớp.
2. Collection **không** khớp từ khóa loại trừ của dịp. Ví dụ `christmas-in-july` không thuộc Christmas, `lunar-new-year` không thuộc New Year (Vi, 2026-11-19).
3. Collection đang được trang chủ lovepop.com giới thiệu (Vi, 2026-11-20). Chỉ khi chưa từng đọc trang chủ lần nào thì mọi collection đều được tính.
4. Cộng thêm mọi **collection con** (bubble) của collection đã khớp, dù tên là gì (Vi, 2026-11-27). Danh sách collection con lấy từ trang của collection cha; khi chưa đọc được trang cha thì dùng danh sách nhập tay (tham số chung `collection-children`, cũng trong cơ sở dữ liệu).

**Lịch dịp:**

- Một dịp hiện trên Bảng điều khiển khi ngày (hoặc khoảng ngày) của nó giao với khoảng từ hôm nay đến 90 ngày tới. Dịp đang diễn ra hôm nay vẫn hiện; dịp đã qua hẳn thì không. Xếp theo ngày, gần nhất trước (Vi, 2026-11-19).
- Dịp không xác định được ngày từ nguồn nào thì liệt kê riêng là chưa có ngày, không đoán.
- Ngày lễ lấy từ nguồn lịch trên web (có nguồn dự phòng và quy tắc tính tay cho dịp không có trong lịch); lịch được lấy lại khi cũ hơn 7 ngày.
- Danh sách sản phẩm của một collection cũ hơn 24 giờ (hoặc chưa đọc lần nào) được đọc lại trước khi tính Part B; danh sách collection trên trang chủ cũ hơn 24 giờ cũng được đọc lại. Tới khi đọc lại, số Part B trên Bảng điều khiển chỉ là ước chừng.
- Dịp không theo mùa (Birthday, Any time, Love, Anniversary, Thank You...) không nằm trong danh sách dịp nên không bao giờ được gợi ý.
- Part B chỉ có với dịp là một giá trị dịp trong Odoo. `Christmas in July` chỉ có collection, không có Part B.

## 10. Xuất Excel

- Phạm vi: một collection (chỉ những gì trang đang hiển thị theo bộ lọc), danh sách Part B của một dịp lễ, hoặc mọi collection đã quét (đủ mọi dòng). Không áp bộ lọc thì gồm cả sản phẩm Done.
- Sheet `Summary`: mỗi collection (hoặc dịp lễ) một dòng với Collection, Title, Products, Done, With FAIL, With MANUAL, With NO_REFERENCE, Image PENDING, Last scanned, Exported rows. Các số "With …" không tính sản phẩm Done. `Image PENDING` đếm sản phẩm chưa Done có dòng `PENDING` (trên thực tế chỉ dòng hình ảnh mới có thể `PENDING`).
- Mỗi nhóm một sheet: Price, Name, Description, Image-Description, và Season khi có dòng season_gap. Mỗi dòng là một mục kiểm tra của một sản phẩm, gồm cả `PASS` và `SKIPPED`.
- Cột: Collection, SKU, Title, PDP URL, Configuration, License, Check item, On site, Rule, Auto status, Reason, Review status, Note, Checked at, Listing (ghi chú khi sản phẩm chỉ có ở lưới hiển thị hoặc chỉ có ở collection Shopify).
- Ô "Auto status" tô màu theo trạng thái; hàng tiêu đề cố định, có bộ lọc.
- Không xuất: cờ quy tắc sai, căn cứ chi tiết, thông tin Done và danh sách thay đổi khi mở lại.
