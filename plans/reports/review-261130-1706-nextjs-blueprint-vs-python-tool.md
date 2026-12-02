# Review bản vẽ "PDP Audit – Bản vẽ app" (Next.js) so với tool Python hiện có

Ngày: 30/11/2026 · Input: `PDP Audit – Bản vẽ app.html` (đề xuất 29/11, tự ghi "chưa đối chiếu với code thật") · Đối chiếu: `lovepop-pdp-audit/` (code, docs, DB)

## Kết luận
**Kiến trúc hợp lý, nhưng nghiệp vụ trong bản vẽ chưa đúng và còn thiếu nhiều.** Bản vẽ được dựng từ tài liệu tóm tắt nên bỏ sót các phát hiện quan trọng lúc recon và các quyết định của Vi. Nếu code đúng theo bản vẽ, app mới sẽ:
- sai danh sách/thứ tự sản phẩm của collection (thiếu Constructor)
- FAIL sai hàng loạt về giá (so với Odoo thay vì bảng giá chuẩn + rule SKU cũ)
- tràn ~11.000 SKU "chỉ trong Odoo" (đúng ra phải bỏ qua)
- mất check mô tả, season, bubble, Personalize

Cần sửa bản vẽ trước khi code. Ngoài ra nên cân nhắc lại có cần viết lại hay không (mục 4).

## 1. Phần đúng / tốt hơn bản Python
| Điểm | Nhận xét |
|---|---|
| Worker riêng + bảng `jobs` | Hợp lý cho job lâu và kiểm soát 429; UI không treo |
| Mọi lượt chạy do người bấm | Khớp nguyên tắc "lịch sự với site" |
| Check bằng code, không dùng AI | Đúng |
| `check_results` khoá theo **SKU** | Tốt hơn bản Python (đang khoá theo handle, lệch với review khoá theo SKU) |
| `image_checks` lưu phiên bản prompt + đánh giá Đúng/Sai | Giải quyết K8 (AI chấm lệch nhau), đo được độ chính xác |
| Cảnh báo "Fixed mà vẫn FAIL", nút "Quy tắc sai" | Tính năng mới có ích |
| `ai-queue/` không chứa Odoo/doanh thu | Đúng hướng bảo mật |
| SQLite local → Postgres khi deploy | Hợp với hướng cho team dùng |
| Bỏ ràng buộc Python 3.15 / không có C compiler | Được lợi phụ |

## 2. Sai nghiệp vụ (phải sửa)
| # | Bản vẽ | Thực tế (code + docs) | Hậu quả nếu giữ |
|---|---|---|---|
| E1 | Danh sách SP collection lấy từ Shopify `products.json` | Grid thật của trang lấy từ **Constructor.io** (`ac.cnstrc.com/browse/collection_id/<id>`). Grid id ≠ handle (Christmas → `holiday-cards`). Shopify membership chỉ dùng để flag "only on live page / only in Shopify". Vd `holiday-card-packs`: 61 sp trên trang vs 44 trong Shopify | Sai mục tiêu số 1: "xem mọi PDP theo đúng thứ tự trên trang" |
| E2 | Giá: `variant.price` = `retail_price` Odoo + bảng giá, "bằng nhau theo cent" | Chuẩn là **bảng giá YAML** theo config + variant + licence. Bằng → PASS, cao hơn → FAIL, thấp hơn: SKU cũ (≤5000) → PASS, SKU mới → MANUAL, VB/PA lẫn cũ/mới → MANUAL. Pack không có giá cố định → mode của peer group (hoà → MANUAL). Variant riêng: Plushpop removable, Light & Music, Ornament metal/slicegami, Wreath theo số CP, Nesting, Grand Bouquet, Gilded Gold. Odoo `retail_price` chỉ là check phụ "sync issue?" | FAIL sai toàn bộ sp trong permanent sale; sai pack/bundle |
| E3 | Compare-at: "bằng nhau hoặc cùng trống" | Lệch → **MANUAL**, không phải FAIL. `"0.00"` = không sale | FAIL sai |
| E4 | Nhóm "Chỉ trong Odoo" → trang lệch nguồn | Odoo có ~19.200 sp, chỉ ~8.256 Active + Online Store. SKU chỉ có trong Odoo là **ngoài phạm vi** (Vi chốt). Recon: join 1:1 với sp active online | Trang lệch nguồn tràn ~11.000 dòng vô nghĩa |
| E5 | Không có skip-list | Bỏ hẳn các config Subscription Pack, Service-Other, Service-SAS, Unassigned, Other (Do Not Use), Not Applicable | Check sai trên sp không cần audit |
| E6 | Status: PASS · FAIL · MANUAL · NO_REFERENCE · PENDING | Thiếu **SKIPPED** (skip-list, Flash Sale). DB hiện có 3.449 dòng SKIPPED | Mất lý do bỏ qua |
| E7 | Flash Sale là "câu hỏi mở" | Đã có lời giải: metafield `flash_sale_badge`, render `.flash-sale-badge` trong PDP HTML (tag "Q4 Seasonal Flash Sale" không tin được). Có badge → SKIPPED mọi dòng giá | Thiếu → FAIL giả với sp đang sale |
| E8 | Không nhắc nút **Personalize (+$5)** | `<personalize-button>` trong PDP HTML = sp có slide-out note (SAS); là input bắt buộc của rule ảnh | Rule ảnh slide-out note không chạy được |
| E9 | Không fetch PDP HTML | Flash Sale + Personalize **chỉ** có trong PDP HTML (hoặc Admin API). Quy tắc: chỉ fetch PDP HTML cho collection đang mở/rescan (C6) | Thiếu E7, E8 |
| E10 | "Danh sách SKU giảm giá vĩnh viễn thật" là câu hỏi mở | Vi đã chốt: dùng ngưỡng SKU ≤ 5000 (`old_sku_max`), SKU mới thấp hơn → MANUAL | Hỏi lại câu đã trả lời |
| E11 | Lấy Shopify "≤ 1 req/s, Retry-After" | Chặn thật là **Cloudflare 429 theo fingerprint client** (PowerShell 200, httpx 429 cùng lúc). Chính sách: chờ 1 lần (max 60s), retry 1 lần, rồi dừng cả job; log time/URL/cf-ray; không lách. Node `fetch` cũng là client không phải trình duyệt → **viết lại không tự hết 429** | Job sync toàn catalog (34 trang) sẽ bị chặn giữa chừng như bản Python |

## 3. Thiếu chức năng so với bản đang chạy
| Chức năng | Có trong Python | Bản vẽ |
|---|---|---|
| 17 check item: `price`, `price_signals`, `odoo_retail`, `odoo_msrp`, `odoo_compare_at`, 9 `name_*`, 3 `desc_*` | Có | Chỉ có giá, giá gạch, tên |
| Check mô tả D1–D3 (đoạn văn ≥12 từ, Cover/Inside/Front, chính tả + miễn trừ) | Có (27/11) | **Thiếu** |
| Chính tả N5/D3 (pyspellchecker + whitelist + tên licence) | Có | Thiếu; Node cần thư viện khác → kết quả sẽ khác |
| N6 recipient qua `recipient_aliases.yaml`, N7 licence, N8 trùng toàn catalog | Có | Chỉ ghi "N1–N8 regex" |
| Collection on-site (link từ home page, 132/577) | Có | Thiếu → hiện cả 577 collection |
| Bubble sub-collection (đọc `…__carousel_pinning…` + list tay) | Có | Thiếu |
| Season: lịch Google + backup, 90 ngày, Part A/Part B `/season/<occasion>` | Có | Chỉ "ngày lễ sắp tới" trên dashboard |
| Panel "Missing reference prices" (NO_REFERENCE) | Có | Thiếu |
| Offline scan khi bị 429 (grid từ Constructor + catalog cache) | Có | Thiếu |
| `check-access` (bằng chứng cho IT) | Có | Thiếu |
| Image check: 600px, `same_as` cho ảnh trùng, `--only-sentiment/--no-sentiment`, dedupe chéo collection, `image-status` | Có (30/11, để giảm token) | Có 768px, thiếu các tối ưu này → tốn token hơn |
| Excel: Summary + 1 sheet/area, màu, freeze, autofilter | Có | Chỉ ghi "Excel" |

## 4. Rủi ro của chính quyết định viết lại
| Rủi ro | Chi tiết |
|---|---|
| Port lại toàn bộ rule | ~1.700 dòng logic (`price.py` 710, `naming.py` 507, `content.py` 152, `image_desc.py` 340) + 249 test là các ví dụ và quyết định của Vi trong 3 tuần. Viết lại = rủi ro lệch rule cao nhất của dự án |
| Rule chuyển sang Google Sheet | Spec gốc: rule là YAML, **mỗi rule có unit test**. Phần nhiều rule là logic (variant, ngưỡng, miễn trừ, peer group), không phải bảng tra. Sheet sửa tự do = rule thay đổi không có test. Còn cần thêm Google service account (bản vẽ ghi "không cần key") |
| Dữ liệu đang có | 271 review, 742 image check (đã tốn hàng triệu token), 26.877 kết quả. Bản vẽ không có bước migrate |
| Người dùng | Vi không phải dev, đang dùng Windows. 2 tiến trình Node (web + worker) phức tạp hơn 1 file `.bat` hiện tại |
| Thời điểm | Mùa Christmas đang chạy, ngay sau là Hanukkah, New Year, Valentine. Blocker thật (Cloudflare, Odoo) không giải quyết được bằng việc viết lại |

## 5. Khuyến nghị
**Chọn 1 trong 2 hướng:**

**Hướng 1 (khuyến nghị): giữ Python, nâng cấp dần theo các ý tốt của bản vẽ.** Thêm bảng `jobs` + worker (job sync chạy nền), khoá `check_results` theo SKU, version prompt + Đúng/Sai cho image check, cảnh báo Fixed-vẫn-FAIL, nút "Quy tắc sai", Postgres khi deploy. Giữ nguyên 249 test.

**Hướng 2: vẫn viết lại Next.js** (nếu có lý do cứng: team chỉ có dev JS, cần UI phức tạp, hosting chuẩn Node…). Khi đó bắt buộc:
1. Sửa bản vẽ theo E1–E11 và mục 3
2. Giữ rule dạng file có test (YAML/JSON trong repo), không chuyển sang Google Sheet. Nếu muốn sửa trên Sheet thì chỉ cho bảng giá, có bước validate + test khi import
3. **Parity harness**: chạy bản Python trên DB hiện tại → 26.877 kết quả làm golden; app mới phải ra cùng status cho cùng input trước khi thay thế. Port 249 test thành fixture
4. Script migrate `reviews`, `signoffs`, `image_checks` từ SQLite cũ
5. Giữ nguyên chính sách 429 + offline mode; Cloudflare vẫn cần IT xử lý

## Câu hỏi chưa giải quyết
- Lý do chọn viết lại Next.js thay vì nâng cấp bản Python là gì (team, hosting, UI)?
- Ai sẽ dùng: vẫn chỉ Vi, hay cả team (cần auth/hosting)?
- Google Sheet rule: Vi có đồng ý chuyển nguồn rule khỏi YAML không?
- Thời gian chạy song song 2 bản để đối chiếu (câu hỏi mở của chính bản vẽ)?
