# Phân tích nghiệp vụ — Lovepop PDP Audit Tool

- Nguồn: `English (1).pdf` (Requirements & Technical Overview, 30/11/2026, tác giả Vi Hoang, 19 trang)
- Mục đích: nắm nghiệp vụ đủ sâu để lên plan triển khai
- Giới hạn: thư mục chỉ có PDF. **Chưa có** source code, `CLAUDE.md`, `docs/*_RULES.md`, file YAML giá. Mọi chi tiết rule bên dưới là từ bản tóm tắt trong PDF, giá tham chiếu đầy đủ chưa thấy.

---

## 1. Bài toán trong 1 đoạn

Lovepop.com có ~8.250 sản phẩm đang bán, >570 collection, trong đó ~6.000 là Design Sentiment Bundle. Team Site Merchandising (Vi) đang check tay từng trang sản phẩm (PDP) xem **giá, tên, mô tả, ảnh** có đúng quy định không. Tool này tự động hoá việc đó: đọc dữ liệu thật trên site + Odoo, so với bộ rule (YAML), ra kết quả từng dòng check, để người review đánh dấu và xuất Excel cho team sửa. **Tool chỉ đọc**, không bao giờ sửa sản phẩm — sửa làm tay trong Shopify/Odoo, rồi rescan để xác nhận.

Hiện trạng: tool đã build xong (phase 0–5), đang pilot (phase 6), 248 test pass, chạy local trên máy Windows của Vi. Blocker chính: Cloudflare chặn (HTTP 429) nên phải chạy offline từ cache ngày 17/11.

Tài liệu này thực chất là **yêu cầu gửi team Tech**: review code/rule + cấp quyền truy cập + hạ tầng (Cloudflare, Odoo data, Git/CI, backup, hosting).

---

## 2. Thuật ngữ nghiệp vụ (glossary)

| Thuật ngữ | Nghĩa |
|---|---|
| PDP | Product Detail Page — trang chi tiết 1 sản phẩm trên lovepop.com |
| Collection | Trang danh mục (vd Christmas). Có handle (slug URL) |
| On site | Collection được link từ home page (menu, footer, body). Chỉ collection on-site mới được audit |
| Bubble (sub-collection) | Collection con hiện dạng bong bóng/carousel trên trang collection cha (vd Christmas → Funny, Boxed, Advent…). Tính là on-site, thuộc season của cha |
| Constructor grid | Lưới sản phẩm thật trên trang do Constructor.io trả về (thứ tự + danh sách). **Khác** Shopify collection membership. Grid id có thể khác handle (Christmas `pop-up-christmas-cards` → grid `holiday-cards`) |
| Catalog index | Bản cache toàn bộ sản phẩm từ `/products.json` (34 trang, 8.256 sp), refresh thủ công. Bản hiện tại: 17/11 |
| SKU | Mã sản phẩm, khoá join site ↔ Odoo (`default_code`). Tiền tố gặp trong tài liệu: LP, CP, VB, PA |
| Old SKU | Phần số của SKU ≤ 5000 (`old_sku_max`). Sản phẩm cũ được phép bán dưới giá tham chiếu (permanent sale) |
| VB / PA SKU | Bundle/pack. Tuổi (old/new) tính theo SKU thành phần trong Odoo, bỏ qua thẻ Design Sentiment |
| Product Configuration | Loại sản phẩm theo Odoo (Pop-Up Card, Plushpop Card, Ornament, Wreath, Light & Music, Bouquet…). **Luôn lấy từ Odoo, không suy từ title** |
| Licence | Thương hiệu bản quyền (Disney, Star Wars…). Chỉ lấy từ Odoo `x_taxonomy_license`. Không dùng `lp_licensed_product` (bị tick cả cho đối tác royalty) |
| Design Sentiment Bundle / Sentiment Set | Bộ "… Sentiment Set for {recipient}", chiếm ~6.000 sp |
| Flash Sale badge | Metafield `flash_sale_badge` → render `.flash-sale-badge` trong PDP HTML. Có badge = bỏ qua toàn bộ check giá. Tag "Q4 Seasonal Flash Sale" không tin được |
| Personalize button / SAS | Nút "Personalize (+$5)" trên PDP = sản phẩm có slide-out note (SAS, tấm giấy trắng có tab tim tròn). Chỉ đọc được từ PDP HTML |
| Cover / Inside / Front | Dòng trong `body_html` mô tả chữ ngoài bìa / bên trong thiệp. Loooooong Card dùng "Front:" |
| Season / Occasion | Dịp lễ trong 90 ngày tới (Christmas, Hanukkah, Valentine…). Part A = collection khớp keyword; Part B = sp có occasion trong Odoo nhưng chưa nằm trong collection nào của dịp đó |
| Check item | 1 dòng kiểm tra cụ thể trên 1 sản phẩm (vd N2 #-Pack, D2 Cover/Inside) |
| Done / sign-off | Người review chốt "xong" cả sản phẩm, kèm fingerprint; sản phẩm đổi thì tự mở lại |

---

## 3. Actor & phạm vi

**Actor**
| Actor | Vai trò |
|---|---|
| Vi (Site Merchandising) | User duy nhất hiện tại. Chạy scan, xem kết quả, review, xuất Excel, trả lời câu hỏi rule, export Odoo bằng tay |
| Team merchandising | Nhận Excel, sửa sản phẩm trong Shopify/Odoo. Sau này: xem read-only |
| Claude Code (trong plan của Vi) | Làm image check (xem ảnh, chấm điểm), không qua API key |
| IT / Tech | Cấp Cloudflare rule, quyền Odoo/Snowflake/Shopify, Git, CI, backup, hosting |

**Trong phạm vi**
- Sản phẩm active + published trên Online Store (kể cả hết hàng)
- Collection link từ home page + bubble của chúng

**Bỏ qua hoàn toàn** (theo Product Configuration Odoo): Subscription Pack, Service-Other, Service-SAS, Unassigned, Other (Do Not Use), Not Applicable.

**Ngoài phạm vi**
- Ghi/sửa bất cứ gì trên site, Shopify, Odoo
- Sản phẩm không có trên site, SKU chỉ có trong Odoo
- Check giá sản phẩm Flash Sale (giá sale không có rule)
- Gọi AI API trả phí

---

## 4. Nguồn dữ liệu — field nào lấy từ đâu

| Dữ liệu | Nguồn | Ghi chú nghiệp vụ |
|---|---|---|
| Danh sách collection | `/collections.json` | |
| Collection nào on-site | HTML home page | Cần lovepop.com (đang bị 429) |
| Grid id + bubble links | HTML trang collection (`data-constructor-collection-id`, section `…__carousel_pinning…`) | Bubble reader **chưa chạy trên trang thật** (K5) → đang dùng list tay `collection_children.yaml` |
| Danh sách + thứ tự sp hiển thị | Constructor `ac.cnstrc.com/browse/collection_id/<id>` | Public key của site. Chưa bị rate limit. Cần Tech xác nhận được phép dùng |
| Shopify membership | `/collections/<h>/products.json` | Để so "chỉ trên grid" vs "chỉ trong Shopify" |
| Title, giá bán, compare-at, variant, tags, body_html, ảnh | `/products/<h>.js`, catalog index | `compare_at_price = "0.00"` nghĩa là không sale |
| Flash Sale, Personalize | **Chỉ** PDP HTML | Offline thì không biết (K2) |
| Configuration, product type, licence, recipient, occasion, unit count, bundle components, retail/compare-at/original price, front-end name | Odoo export `.xlsx` tay trong `data/odoo/` | File mới nhất thắng. Map cột ở `odoo_columns.yaml`. File hiện tại 11/11, Odoo đổi ~570 sp/ngày (K4) |
| Giá tham chiếu, giá bundle, pattern tên, rule mô tả, season, alias recipient, whitelist chính tả | YAML `data/rules/`, `config/` | **Source of truth** của rule |
| Ngày lễ | Google public calendars, backup Hebcal, Nager.Date, rule tự tính | Không cần key |
| Ảnh | Shopify CDN `?width=1024` | Resize bằng CDN vì không có Pillow |
| Traffic (pageview collection) | Snowflake qua connector của Claude | App không query được, chỉ dùng ad-hoc để chọn collection |

Join site ↔ Odoo theo SKU, 1:1 với sản phẩm active Online Store.

---

## 5. Luồng nghiệp vụ end-to-end

```mermaid
flowchart TD
    A[Chọn collection<br/>season panel / traffic / bubble] --> B{lovepop.com<br/>đọc được?}
    B -- có --> C[Đọc HTML collection<br/>grid id + bubble links]
    B -- 429 --> C2[Offline: grid id từ config<br/>data từ catalog 17/11]
    C --> D[Constructor: list + thứ tự sp]
    C2 --> D
    D --> E[Shopify JSON + PDP HTML từng sp<br/>Flash Sale, Personalize]
    D -. offline bỏ qua .-> F
    E --> F[Join Odoo theo SKU]
    F --> G[Chạy check giá / tên / mô tả<br/>lưu check_results]
    G --> H[/check-images: Claude Code<br/>image-batch → xem ảnh → results.json → image-import/]
    G --> I[Vi review trên web UI<br/>OK / Needs fix / Fixed + note]
    H --> I
    I --> J[Export Excel cho team]
    J --> K[Team sửa trong Shopify/Odoo]
    K --> L[Rescan]
    L --> M{Sp đã Done<br/>bị đổi?}
    M -- có --> N[Tự mở lại + diff field]
    M -- không --> O[Giữ Done]
```

Điểm cần nhớ:
- Review và Done lưu theo **SKU**, nên đi theo sản phẩm sang mọi collection (1 sp nằm ở nhiều collection chỉ review 1 lần).
- Scan **không bao giờ xoá** review và sign-off.
- PDP HTML chỉ fetch cho collection đang mở/rescan, không quét cả site một lúc (C6).

---

## 6. Mô hình kết quả check

6 trạng thái, mọi trạng thái khác PASS đều có lý do ngắn:

| Status | Khi nào |
|---|---|
| PASS | Đúng rule |
| FAIL | Sai rule rõ ràng |
| MANUAL | Tool không tự quyết được → người xem. Nguyên tắc "never guess": case chưa có rule thì MANUAL, không đoán |
| NO_REFERENCE | Chưa có giá/rule trong file tham chiếu → gom lên panel "Missing reference prices" để Vi gửi giá 1 lần |
| SKIPPED | Bỏ qua có lý do (skip-list, Flash Sale) |
| PENDING | Image check chưa chạy, hoặc bị reset do sản phẩm đổi |

Ví dụ reason: "Expected $19 (Plushpop, standard, non-license), site shows $24".

---

## 7. Rule engine chi tiết

### 7.1 Giá (price)

Giá so sánh = **giá bán** trên PDP, không phải giá gạch (compare-at).

```mermaid
flowchart TD
    S[Sản phẩm] --> A{Config trong skip-list?}
    A -- có --> SK1[SKIPPED]
    A -- không --> B{Có Flash Sale badge?}
    B -- có --> SK2[SKIPPED mọi dòng giá]
    B -- không/không biết --> C{Có trong Odoo?}
    C -- không --> M1[MANUAL]
    C -- có --> D{Nhiều hơn 1 variant?}
    D -- có --> M2[MANUAL]
    D -- không --> E{Xác định giá kỳ vọng}
    E -- pack/bundle có trong bundle_prices --> P1[Giá cố định]
    E -- pack/bundle không có --> P2[Mode giá của peer group<br/>config+subtype+size+licence]
    E -- lẻ --> P3[retail_prices theo config + variant + licence]
    E -- không có --> NR[NO_REFERENCE]
    P1 & P2 & P3 --> F{So giá bán}
    F -- bằng --> PASS
    F -- cao hơn --> FAIL
    F -- thấp hơn --> G{SKU cũ ≤5000?}
    G -- cũ --> PASS2[PASS - permanent sale]
    G -- mới --> M3[MANUAL]
    G -- VB/PA lẫn cũ/mới --> M4[MANUAL]
```

Các nhánh variant đặc biệt (quyết định giá kỳ vọng):
| Dòng sp | Rule |
|---|---|
| Plushpop | Standard vs removable — theo product type Odoo, đối chiếu câu "slide out your character" |
| Light & Music | Light-Up vs Music and Lights — theo title |
| Ornament | Metal $24, slicegami/classic $13 |
| Wreath | Theo số CP: ≥5000 mới $19, <5000 cũ $24, licensed $26 (ngưỡng đổi 5500 → 5000 ngày 27/11) |
| Nesting Card | Rule riêng (chi tiết không có trong PDF) |
| Grand Bouquet, Gilded Gold | Giá theo biến thể title |
| Giá cố định mới (12/11) | Pop-Up Card 3-Pack $34, Plushpop Card & Bouquet $34 |

Các dòng đối chiếu Odoo (check item riêng):
| Đối chiếu | Kết quả khi lệch |
|---|---|
| Giá original Odoo vs giá tham chiếu | FAIL |
| Giá site vs `retail_price` Odoo | FAIL ("sync issue?") |
| Compare-at site vs compare-at Odoo | MANUAL |
| Odoo thiếu giá | MANUAL |

Offline workaround (K2): không biết Flash Sale → FAIL giá được hạ thành MANUAL nếu giá site khác Odoo.

### 7.2 Tên (N1–N9)

Configuration luôn lấy từ Odoo → sp đặt tên sai loại vẫn bị bắt.

| Check | Rule | Kết quả |
|---|---|---|
| N1 Pattern | Title khớp suffix của config, vd "{name} Plushpop Card", đúng cả ™/® | FAIL |
| N2 #-Pack | "3 Pack" thiếu gạch nối → phải "3-Pack" | FAIL |
| N3 Trademark | ™/® bắt buộc có, không lặp, không có space phía trước | FAIL |
| N4 Format | Space thừa/đầu/cuối, dấu câu lạc, ngoặc không đóng → FAIL; lỗi Title Case → MANUAL | FAIL/MANUAL |
| N5 Chính tả | pyspellchecker + whitelist + tên licence | MANUAL kèm từ nghi sai |
| N6 Recipient | "… Sentiment Set for {recipient}" vs recipient Odoo qua `recipient_aliases.yaml` | Lệch FAIL; Odoo ghi chung chung MANUAL |
| N7 Licence | Title phải nêu đúng licence Odoo; cách viết khác của cùng brand vẫn PASS; brand khác FAIL | FAIL |
| N8 Trùng tên | Title chuẩn hoá trùng trên 2 PDP (toàn catalog) | FAIL |
| N9 Tên Odoo | Title site vs `x_front_end_name_edit`, có diff ký tự | (PDF không ghi status, cần hỏi) |

### 7.3 Mô tả (D1–D3, thêm 27/11)

| Check | Rule | Kết quả |
|---|---|---|
| D1 Có mô tả | Đoạn văn ≥12 từ ngoài các dòng Size/Quantity/Cover/Inside. Pack chỉ có list "Included in…" cũng tính là thiếu | MANUAL |
| D2 Cover/Inside | Thiệp lẻ cần cả 2 dòng. Loooooong Card cần "Front:". Miễn: Ornament, Nesting, Playpop, Moments, Press. Lovepop Card SKU ≤5000 miễn | MANUAL (167 toàn site) |
| D3 Chính tả | Từ điển + `spell_whitelist`; bỏ qua tên riêng, chơi chữ có gạch nối, viết tắt, từ kéo dài, URL; chữ IN HOA vẫn check | MANUAL (~185 toàn site) |

### 7.4 Ảnh vs mô tả (6 check)

Chạy bên ngoài app, bằng Claude Code trong plan của Vi:
1. `image-batch -c <handle>` → tải ảnh (≤1024px) + `manifest.json` (text, cờ Personalize, fingerprint)
2. Claude xem từng ảnh, chấm 6 check: **product type, subject, cover text, inside text, feature claims, wrong images**. Collection lớn chia cho sub-agent song song
3. `image-import results.json` → validate, lỗi 1 chỗ là reject cả file
4. Kết quả tự về PENDING khi ảnh / title / mô tả / Cover-Inside / config đổi

Rule slide-out note (feature claim): PASS nếu thấy tab tim trong ảnh **hoặc** PDP có nút Personalize; FAIL nếu không có cả 2; MANUAL nếu không biết cờ Personalize.

Chi phí: 11–21K token/sp. Ước tính:
| Phạm vi | Số sp | Token |
|---|---|---|
| Christmas còn lại (non-sentiment) | 161 | ~2–3,4M |
| Sentiment sets Christmas | 456 | ~6–8M (PDF ghi) |
| Toàn bộ Christmas | 1.240 | ~14–26M |
| Toàn catalog | 8.250 | ~90–170M |

### 7.5 Season

- Panel các dịp trong 90 ngày tới. Christmas in July (25/7) là dịp riêng; Graduations 1/5–30/6.
- **Part A**: collection on-site có title/handle khớp keyword của dịp + bubble của chúng.
- **Part B** (`/season/<occasion>`): sp có occasion Odoo = dịp này nhưng không nằm trong collection Part A nào → cờ "Not yet in any <occasion> collection". Đây là check **merchandising coverage**, không phải check nội dung.

---

## 8. Review, Done và export

```mermaid
stateDiagram-v2
    [*] --> ChuaReview
    ChuaReview --> OK
    ChuaReview --> NeedsFix
    NeedsFix --> Fixed
    OK --> ResultChanged: rescan ra kết quả khác
    Fixed --> ResultChanged: rescan ra kết quả khác
    ResultChanged --> OK
    ResultChanged --> NeedsFix
```

- **Review theo dòng**: OK / Needs fix / Fixed + note, autosave, khoá = SKU + check item. Lưu `status at review time` để hiện badge "result changed since review". Có bulk action.
- **Done theo sản phẩm**: chụp fingerprint + snapshot. Rescan thấy đổi → tự mở lại, kèm diff field ("price $19 → $24", "2 images replaced").
- **Excel**: theo collection (có filter) hoặc tất cả collection đã scan. Sheet Summary + 1 sheet/area (price, name, desc, image), màu theo status, freeze header, autofilter.
- **UI**: Dashboard (season panel, tile tổng, missing reference prices, độ tươi dữ liệu, bảng collection). Trang collection: sp theo thứ tự grid, thumbnail + lightbox, mỗi check item 1 dòng (On site | Rule | Auto result | Review | Note), filter, dòng PASS thu gọn, bảng bubble.

---

## 9. Data model (SQLite `data/audit.db`)

| Bảng | Khoá | Nội dung |
|---|---|---|
| products | handle | SKU, title, giá, compare-at, availability, số variant, tags, mô tả, Cover/Inside, ảnh, Flash Sale, Personalize, thời điểm fetch |
| collections | handle | Title, count, grid id, count grid/Shopify, lỗi grid, on-site, last scanned |
| collection_products | collection + handle | Vị trí grid, nguồn (both / grid only / Shopify only) |
| collection_children | parent + child | Bubble: vị trí, label, nguồn (page/manual) |
| odoo_products | SKU | Config, product type, active-online, toàn bộ field Odoo dạng JSON |
| check_results | handle + check item | Giá trị site, rule text, status, reason, basis, detail JSON |
| image_checks | handle | JSON 6 check, quan sát, tóm tắt, fingerprint, model note |
| reviews | SKU + check item | Status review, note, status lúc review |
| signoffs | SKU | Thời điểm Done, note, hash, snapshot, thời điểm + diff mở lại |
| meta | key | Độ tươi dữ liệu |

Migration: danh sách thêm cột in-place, giữ dữ liệu cũ.

---

## 10. Yêu cầu phi chức năng

| Mảng | Yêu cầu |
|---|---|
| Read-only | Không ghi vào lovepop.com / Shopify / Odoo |
| Lịch sự với site | ≤2 req/s, 1,5s giữa các trang JSON bulk, User-Agent mô tả rõ, disk cache, retry backoff |
| Xử lý 429 | Chờ 1 lần (Retry-After, max 60s), retry 1 lần, rồi dừng cả job; các request sau fail ngay; giãn 2s sau 429; log đủ time/URL/cf-ray/retry-after/body |
| Không lách | Không giả header trình duyệt, không đổi TLS stack. Cách sửa duy nhất: IT mở rule |
| Rule là data | Rule ở YAML; mỗi rule có unit test từ ví dụ của Vi |
| Never guess | Case chưa có rule → MANUAL + gom thành câu hỏi |
| Bảo mật | Không secret trong repo; token để `.env` |
| Môi trường | Python 3.15, Windows, không có C compiler → chỉ lib pure-Python |
| Mở rộng | Tách render khỏi data để thêm snapshot/hosting read-only sau |
| Usability | Vi không phải dev: 1-click start, README đơn giản |

---

## 11. Phân tích rủi ro và điểm chưa chặt (phát hiện thêm khi đọc)

Đây là phần quan trọng nhất cho plan. Mức độ: 🔴 cao · 🟡 trung bình · 🟢 thấp.

### 11.1 Nghiệp vụ / rule

| # | Vấn đề | Mức | Gợi ý |
|---|---|---|---|
| R1 | **Ngưỡng SKU 5000 không nhất quán**: rule chung "old = ≤5000", Wreath "≥5000 = mới". SKU đúng 5000 là cũ ở rule chung nhưng mới ở Wreath | 🟡 | Hỏi Vi chốt 1 ngưỡng, thêm test biên 4999/5000/5001 |
| R2 | **Peer-group mode** cho pack không có giá cố định: nếu đa số trong nhóm đang sai giá thì mode sai → sp đúng bị FAIL. Nhóm nhỏ (1–2 sp) hoặc hoà mode thì không có nghĩa | 🟡 | Đặt ngưỡng tối thiểu kích thước nhóm, hoà → MANUAL; ưu tiên đẩy giá vào `bundle_prices.yaml` |
| R3 | **Lệch thời điểm dữ liệu**: catalog 17/11, Odoo 11/11, Odoo đổi ~570 sp/ngày → check "site vs Odoo retail_price" có thể FAIL giả hàng loạt | 🔴 | Hiện tuổi dữ liệu ngay trên từng dòng; hạ FAIL thành MANUAL khi 2 nguồn lệch ngày > N ngày |
| R4 | **"SKU" của sp nhiều variant** không xác định (Shopify SKU nằm ở variant). Giá thì đã MANUAL, nhưng review/Done khoá theo SKU → không rõ SKU nào | 🟡 | Xác nhận cách tool chọn SKU cho sp nhiều variant |
| R5 | **Khoá lệch nhau**: kết quả check theo `handle`, review/Done theo `SKU`. Đổi handle trên Shopify hoặc 2 handle cùng SKU sẽ làm review lạc | 🟡 | Kiểm code join; thêm test đổi handle |
| R6 | N9 (tên site vs Odoo) không ghi rõ FAIL hay MANUAL | 🟢 | Hỏi lại / đọc NAMING_RULES.md |
| R7 | Rule "Nesting Card special rule" và giá Grand Bouquet/Gilded Gold không có trong PDF | 🟢 | Cần file `retail_prices.yaml`, `PRICING_RULES.md` |
| R8 | Image check **không ổn định** giữa các sub-agent (K8), không tái lập được | 🔴 | Rubric cố định + ví dụ mẫu; lưu model/prompt version; chấm lại mẫu ngẫu nhiên |
| R9 | Image check **tốn token & phụ thuộc người**: phải chạy tay `/check-images`, ăn plan cá nhân của Vi | 🔴 | Quyết định có dùng API trả phí không (hiện out-of-scope); nếu có thì thành job tự động có budget |
| R10 | Part A season khớp bằng keyword title/handle → collection đặt tên không chứa keyword sẽ bị sót, keyword ngắn dễ khớp nhầm | 🟢 | Cho phép map tay collection ↔ occasion trong YAML |

### 11.2 Kỹ thuật / vận hành

| # | Vấn đề | Mức | Gợi ý |
|---|---|---|---|
| T1 | **Cloudflare 429** (K1). PowerShell cùng máy, cùng UA thì 200 → nhiều khả năng rule bot theo fingerprint TLS/HTTP client chứ không phải theo IP | 🔴 | Đúng hướng: xin rule bypass bằng secret header. Đây là blocker số 1 |
| T2 | Flash Sale + Personalize **chỉ có trong HTML** → phụ thuộc scrape | 🔴 | Shopify Admin API (đang để P3) giải quyết luôn Flash Sale (metafield) và phần lớn data, bỏ được scrape. Nên nâng ưu tiên. Personalize cần xác minh nguồn gốc (metafield/tag/theme logic) |
| T3 | Odoo export tay (K4) | 🔴 | Snowflake read-only (đã có interface `OdooSource`) |
| T4 | **Không Git, DB chỉ ở 1 máy** (K7) → mất máy là mất toàn bộ review | 🔴 | Việc đầu tiên: đưa vào Git + backup `audit.db` |
| T5 | Python 3.15 + "không C compiler" ép dùng lib pure-Python | 🟡 | Khi lên server/CI thì dùng Python LTS hơn (3.12/3.13) có wheel đủ, bỏ được ràng buộc này |
| T6 | Bubble reader chưa chạy thật (K5), grid id map tay theo số lượng sp (K6) | 🟡 | Kiểm tra lại ngay sau khi có Cloudflare rule |
| T7 | Dùng public key Constructor — chưa được xác nhận | 🟡 | Hỏi Tech/legal; hoặc xin endpoint nội bộ |
| T8 | Chưa có auth; SQLite single-user | 🟡 | Khi cho team xem: SSO + hosted; cân nhắc Postgres nếu nhiều người ghi review |
| T9 | Server chết khi tắt session Claude (K10) | 🟢 | Đã có workaround `.bat`; lên server thì hết |
| T10 | Code do người không phải dev viết bằng Claude Code | 🟡 | Review code + đối chiếu rule docs là bắt buộc trước khi tin kết quả |

---

## 12. Gợi ý khung plan triển khai

Có 2 kịch bản, plan khác nhau khá nhiều (xem câu hỏi Q1 ở cuối):

- **Kịch bản A — Tiếp quản & production hoá tool đang có** (khả năng cao nhất theo PDF: Tech được nhờ review + cấp hạ tầng)
- **Kịch bản B — Build lại** từ spec này (vd chuyển sang web app nhiều user)

Khung phase cho kịch bản A (thứ tự theo phụ thuộc, size tương đối):

| Phase | Nội dung | Phụ thuộc | Size |
|---|---|---|---|
| 0. Tiếp nhận | Lấy source + docs + YAML + `audit.db`; đưa lên GitHub công ty; backup DB; chạy 248 test | Vi gửi code | S |
| 1. CI | GitHub Actions chạy pytest (+ lint) | 0 | S |
| 2. Mở quyền truy cập (song song) | (a) Cloudflare secret header (P1); (b) Snowflake read-only cho Odoo; (c) Shopify Admin token read_products + metafields; (d) xác nhận Constructor | IT, không phụ thuộc code | — (chờ người) |
| 3. Review code & rule | Đối chiếu `audit/checks/*` với `*_RULES.md`; review 429 trong `http.py`; xử lý R1–R6; bổ sung test biên | 0 | M |
| 4. Thay nguồn dữ liệu | `OdooSource` → Snowflake; thêm Shopify Admin source cho product + Flash Sale; giữ scrape HTML làm fallback cho Personalize nếu chưa có nguồn khác | 2b, 2c, 3 | M |
| 5. Rescan online | Sau Cloudflare rule: rescan toàn Christmas, refresh catalog, chạy bubble reader thật, chấm lại MANUAL slide-out | 2a | S |
| 6. Image check bền vững | Rubric cố định, version prompt; quyết định API hay giữ Claude Code; dedupe sp chéo collection | Quyết định ngân sách | M–L |
| 7. Pilot & chốt câu hỏi | Vi review, sửa false positive vào YAML + test; trả lời 6 câu hỏi mở | 3, 5 | M (theo nhịp Vi) |
| 8. Team access | Static snapshot read-only trước (rẻ) → hosted + SSO sau; backup định kỳ | 0, quyết định hosting | M–L |
| 9. Mở rộng season | Hanukkah, Kwanzaa, New Year, Lunar New Year, Valentine | 7 | S/season |

Đường găng: **Phase 0 → 2a (Cloudflare) → 5**. Không có Cloudflare rule thì mọi kết quả giá/ảnh vẫn dựa trên data 17/11.

Mốc thời gian cần để ý: Christmas sắp hết mùa (hôm nay 30/11), các dịp kế tiếp (Hanukkah giữa tháng 12, New Year, Lunar New Year 2027, Valentine) nằm trong 90 ngày tới → giá trị tool phụ thuộc việc unblock nhanh.

---

## 13. Câu hỏi cần chốt trước khi lên plan

**Câu hỏi cho chính bạn (định hình plan)**
1. "Triển khai" nghĩa là gì: tiếp quản & production hoá tool đang có (A), hay build lại (B)? Có source code không?
2. Người dùng mục tiêu: vẫn chỉ Vi, hay team merchandising nhiều người (cần auth, hosting, ghi review đồng thời)?
3. Hạ tầng đích: máy Windows của Vi, server nội bộ, hay cloud? Có SSO công ty không?
4. Image check: có ngân sách cho AI API trả phí không, hay giữ nguyên chạy qua Claude Code?
5. Ai là đầu mối IT cho Cloudflare / Snowflake / Shopify Admin, và timeline dự kiến?

**Câu hỏi nghiệp vụ còn mở của Vi (từ PDF)**
6. Pack không bao giờ có nút Personalize → bỏ rule slide-out note cho pack, hay ảnh pack bắt buộc thấy note? (9 pack đang MANUAL)
7. Pack lẫn SKU thành phần cũ/mới bán dưới giá tham chiếu: cho phép không?
8. PA8472 vs VB8472 trùng title, VB8472 ẩn khỏi grid → miễn check trùng?
9. LP15753 Active + Online Store trong Odoo nhưng PDP 404 → xử lý thế nào?
10. Bổ sung giá tham chiếu còn thiếu (licensed Light & Music Light-Up, Light & Music 4-Pack…)
11. Grid id cho bubble Religious → Advent Calendars và Box Sets & Packs

**Câu hỏi phát sinh từ phân tích**
12. SKU đúng 5000: cũ hay mới (R1)?
13. N9 lệch tên site vs Odoo là FAIL hay MANUAL (R6)?
14. Peer-group: kích thước nhóm tối thiểu, xử lý khi hoà mode (R2)?
15. SKU dùng làm khoá review cho sp nhiều variant là SKU nào (R4)?
16. Nút Personalize hiển thị dựa trên dữ liệu gì (metafield/tag)? Nếu có trong Admin API thì bỏ được scrape HTML hoàn toàn
