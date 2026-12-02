# Nháp nội dung trang Hướng dẫn (`/guide`), tiếng Việt

- **Trạng thái:** Duyệt 2026-12-02 (chủ dự án "ok" cả 10 đề xuất: Q2 → "lập trình viên", Q6 → bỏ số 10; Q1, Q3–Q5, Q7–Q10 giữ như nháp; Q3 xoá câu "công cụ khác" sau cutover; Q10 guard miễn trang chi tiết)
- **Ngày:** 2026-12-02
- **Sửa 02/12 (người dùng, sau khi duyệt):** bỏ nhắc .bat theo người dùng — xoá `step0`, đổi chữ `problems.jobQueued.action` và `problems.offline.action` (không nhắc file .bat hay cửa sổ đen; app sẽ triển khai trên máy chủ).
- **Nguồn:** đọc code `pdp-audit-web` tại commit `ff80bf5` (nhánh `main`): chữ trên giao diện trong `messages/vi/*.json`, các trang `app/(pages)/**`, component, E2E `tests/e2e/*.spec.ts` (bằng chứng mạnh nhất), `README.md` mục "Hướng dẫn cho Vi", `docs/spec/*`. Chưa chạy app. Lúc đọc, cây làm việc có thay đổi chưa commit của phiên khác (74 file, `messages/` không đổi); số dòng ghi theo cây làm việc ngày 2026-12-02. Trong các file được dẫn, 9 file đang bị sửa dở (`collections-table.tsx`, `mismatch-group-table.tsx`, `rules-section-tabs.tsx`, `season-panel.tsx`, `backup-button.tsx`, `job-launcher.tsx`, `job-progress.tsx`, `job-result-block.tsx`, `open-collection-bar.tsx`): đã soát lại, số dòng dẫn tới vẫn đúng chỗ, nhưng phase 04 nên soát lại lần nữa.
- **Cách đọc:** cột "Chữ người đọc thấy" là chữ đưa vào `messages/vi/guide.json` ở phase 04. Chữ **đậm** là chữ đúng trên giao diện; phase 04 nên lấy lại từ khoá có sẵn (danh sách ở cuối). Cột "Mục" là id gợi ý cho `guide-sections.ts`. Cột "Đối chiếu" chỉ cho người duyệt; đường dẫn tính từ `pdp-audit-web/`, dạng `file:dòng`.
- **Độ dài:** khoảng 1.600 tiếng (âm tiết) phần người đọc thấy, ≈ 5 phút. Muốn ngắn nữa, xem Q8.

## Đầu trang

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| title | Hướng dẫn | — | `plan.md` (tên mục nav); phase-04 Requirements "h1 Hướng dẫn" |
| description | Cách dùng app mỗi ngày, các màn hình, ý nghĩa nhãn và cách xử lý sự cố. | — | Theo §9 (mô tả trang nói trang để làm gì) |
| toc | Làm việc hằng ngày · Các màn hình · Ý nghĩa nhãn · Khi gặp sự cố | `#workflow` `#screens` `#glossary` `#troubleshooting` | phase-04 Architecture (neo mục lục) |

## (a) Luồng làm việc hằng ngày

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| ~~step0~~ | _(đã bỏ)_ | — | 02/12: bỏ nhắc .bat theo người dùng (app sẽ chạy trên máy chủ; luồng bắt đầu từ Bước 1) |
| step1 | **Bước 1 · Nạp file Odoo mới nhất.** Ở **Nguồn dữ liệu · Jobs**, kéo file Odoo .xlsx vào khung **File Odoo**, bấm **Tải lên và kiểm tra** rồi chờ **Hoàn tất**. File mới thay toàn bộ dữ liệu Odoo cũ, nên luôn dùng bản xuất đầy đủ. | `/sources#odoo-upload` | `messages/vi/sources.json:2,9,32,36`; `app/(pages)/sources/page.tsx:48-52`; `components/features/sources/odoo-upload-form.tsx:30-33`; E2E `odoo-upload.spec.ts` "Odoo upload: … a valid export is loaded" (dòng 42-49); thay toàn bộ: `lib/scan/odoo-load.ts:103-105`, `docs/spec/01-du-lieu-dau-vao.md:116-117` |
| step1b | Dashboard báo **Catalog: chưa có dữ liệu** (lần đầu dùng) hoặc **Catalog: … (đã cũ)** thì bấm **Làm mới catalog**, ở trang Nguồn dữ liệu · Jobs hoặc ngay cạnh đó trên Dashboard. | `/` | `messages/vi/common.json` (`freshness.missing`, `freshness.stale`); `messages/vi/sources.json` + `dashboard.json` (`refreshCatalog`); 02/12: thêm trường hợp lần đầu dùng theo người dùng |
| step2 | **Bước 2 · Quét collection.** Mở collection từ **Collections** (hoặc dán link vào ô **Mở collection theo URL hoặc handle** ở đầu trang), bấm **Quét collection** hoặc **Quét lại collection**. Mỗi sản phẩm mất khoảng 1 giây; trang tự cập nhật khi xong. | `/collections` | `components/features/collections/collections-table.tsx:27`; `components/shell/open-collection-bar.tsx:12-14`; `app/(pages)/open/route.ts:7-17`; `components/features/collection-detail/collection-actions.tsx:30`; `messages/vi/collection-detail.json:5,8,9`; `messages/vi/shell.json:25`; `components/features/shared/job-launcher.tsx:31-36`; E2E `jobs-offline-429.spec.ts` "an offline rescan reaches done…" |
| step2b | Khi lovepop.com đang chặn, dùng **Quét offline (dùng cache)**: quét bằng dữ liệu đã tải, không mở lại trang trên lovepop.com. | (trong collection) | `messages/vi/collection-detail.json:10`; `components/features/collection-detail/collection-actions.tsx:31`; E2E `jobs-offline-429.spec.ts:18` (`storefront_requests: 0`); `messages/vi/sources.json:115` |
| step3 | **Bước 3 · Review.** Ở mỗi dòng check, chọn **Ổn**, **Cần sửa** hoặc **Đã sửa** ở cột **Review**, ghi chú nếu cần (tự lưu). Review nhiều dòng: tích ô đầu dòng rồi bấm nút trên thanh hiện ra, ví dụ **Review: Ổn (5 dòng)**. | (trong collection) | `messages/vi/listing.json:13,14,41`; `messages/vi/common.json:11-13`; `components/status/review-status-select.tsx:30-60`; `components/features/shared/autosave-note.tsx:24,28` (lưu sau 1 giây hoặc khi bấm ra ngoài); `components/features/listing/listing-table.tsx:62-69`; E2E `collection-review.spec.ts` "a single and a bulk review survive a reload…" (dòng 41-55) |
| step3b | Bật **Chỉ sản phẩm có vấn đề** để lọc bớt. Nếu quy tắc sai chứ không phải sản phẩm sai, mở trang sản phẩm và tích **Quy tắc sai** ở dòng đó. | (trong collection) | `messages/vi/listing.json:28`; `components/features/product-detail/product-checks-table.tsx:29,37,57`; `messages/vi/product-detail.json:25`; `docs/spec/05-ket-qua-review-va-done.md:57` |
| step4 | **Bước 4 · Done.** Xem xong sản phẩm thì bấm **Done**; sản phẩm ẩn khỏi danh sách và không bị kiểm tra lại. Bấm nhầm thì bật **Hiện sản phẩm đã Done** rồi bấm **Hoàn tác Done**. **Done mọi sản phẩm PASS** đánh dấu một lần mọi sản phẩm không có vấn đề và không có dòng **Cần sửa**. | (trong collection) | E2E `done-reopen.spec.ts:21-30`; `components/features/listing/product-done-cells.tsx:15,36-61`; `messages/vi/listing.json:29,83,86,88`; `messages/vi/collection-detail.json:12,14`; `components/features/collection-detail/collection-actions.tsx:39-49`; `docs/spec/05-ket-qua-review-va-done.md:73-79` |
| step4b | Site hoặc Odoo đổi sau khi Done thì lần quét sau tự mở lại sản phẩm, ghi **Đã đổi từ khi Done ngày …** kèm thay đổi. | (trong collection) | E2E `done-reopen.spec.ts:32-45`; `lib/signoff/reopen.ts:35-39` (ảnh chụp gồm cả Odoo); `messages/vi/listing.json:80`; `docs/spec/05-ket-qua-review-va-done.md:96-100` |
| step5 | **Bước 5 · Xuất Excel.** **Xuất Excel** trong collection tải đúng các dòng đang hiện theo bộ lọc. Cần mọi collection đã quét: bấm **Xuất Excel mọi collection đã quét** trên Dashboard; phạm vi khác: vào **Báo cáo**. | `/collections`, `/`, `/reports` | `messages/vi/collection-detail.json:11`; `app/(pages)/collections/[handle]/page.tsx:36`; `app/api/export/route.ts:2-4`; `messages/vi/dashboard.json:4`; `app/(pages)/page.tsx:46`; `messages/vi/reports.json:9-12,28`; E2E `export.spec.ts` "Xuất Excel downloads a workbook…" |

### Luồng phụ

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| side.season | **Season**: các dịp trong 90 ngày tới. Trong một dịp, phần A là collection theo mùa (mở từng cái để quét); phần B là sản phẩm Odoo của dịp chưa có collection: bấm **Làm mới danh sách và check**, rồi review và Done như thường. | `/season` | `messages/vi/season.json:4,10,13,49`; `lib/season/holidays.ts:108` (90 ngày); `app/(pages)/season/[slug]/page.tsx:61,72-80` (cùng bảng sản phẩm); `docs/business-rules/SEASONS.md:39-52` |
| side.imageCheck | **Kiểm tra ảnh**: bấm **Chuẩn bị**, chạy lệnh trên trang trong Claude Code (nút **Sao chép**), rồi bấm **Nhập kết quả**. Sau đó bấm **Đúng** hoặc **Sai** ở trang sản phẩm để đánh giá kết quả. | `/image-check` | `messages/vi/image-check.json:17,38,68,72-74,76,84,92,149,152,155-156`; E2E `image-check.spec.ts` "prepare with the CDN stub, refuse a broken results file, import the valid one" |
| side.mismatches | **Sản phẩm lệch nguồn**: sản phẩm chỉ có trên trang live, chỉ có trong Shopify, không có trong Odoo, hoặc trùng tên. Bấm tên để mở sản phẩm. | `/mismatches` | `messages/vi/mismatches.json:5-10`; `components/features/mismatches/mismatch-group-table.tsx:22` |
| side.reports | **Báo cáo**: tải Excel theo phạm vi (mọi collection đã quét, một collection, một mùa) và bộ lọc; xem các dòng bị báo **Quy tắc sai**. | `/reports` | `messages/vi/reports.json:9-12,28,31`; `app/(pages)/reports/page.tsx:29-32` |
| side.rules | **Quy tắc**: chỉ xem, gồm 4 thẻ **Hồ sơ sản phẩm**, **Danh mục quy tắc**, **Cấu hình chung**, **Lịch sử**. | `/rules` | `messages/vi/rules.json:2-8`; `components/features/rules-reports/rules-section-tabs.tsx:18,36-48`; `components/features/rules-reports/rule-links.ts:10`; E2E `rules-browser.spec.ts` (4 test) |
| side.backup | **Cài đặt**: bấm **Sao lưu database ngay**; app giữ các bản mới nhất. Thỉnh thoảng chép các bản sao lưu sang ổ khác. | `/settings#settings-backup` | `messages/vi/settings.json:27-29`; `components/features/settings/backup-button.tsx:11,34-37`; `lib/migrate/backup.ts:13` (`DEFAULT_KEEP = 10`); test `tests/unit/pages/rate-limit-banner-and-backup.test.ts` "BackupButton"; `README.md:91-92` — xem Q6 |

## (b) Các màn hình

Một dòng mỗi màn: để làm gì · khi nào vào. Route có tham số không có link (chỉ ghi "mở từ …").

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| screen.dashboard | **Dashboard** — việc nên làm trước, tuổi dữ liệu, mùa sắp tới, Done bị mở lại. Vào đầu ngày. | `/` | `app/(pages)/page.tsx:49-73`; `messages/vi/dashboard.json:3,7,42,52`; E2E `dashboard.spec.ts` |
| screen.collections | **Collections** — mọi collection đang bán, số lỗi, lần quét cuối. Vào để chọn collection cần làm. | `/collections` | `messages/vi/collections.json:3,8,20-28`; `app/(pages)/collections/page.tsx:27-55` |
| screen.collectionDetail | **Một collection** — quét, review, Done, xuất Excel. Mở từ Collections. | — (mở từ `/collections`) | `app/(pages)/collections/[handle]/page.tsx:39-60`; `components/features/collection-detail/collection-actions.tsx:26-34` |
| screen.productDetail | **Một sản phẩm** — mọi check, ô **Quy tắc sai**, ảnh, so sánh site với Odoo, lịch sử. Bấm tên sản phẩm trong collection để mở. | — (mở từ `/collections`) | `app/(pages)/products/[handle]/page.tsx:72-78`; `app/(pages)/products/page.tsx:3-5` (`/products` chuyển về Collections); `messages/vi/product-detail.json:25,33-34,63` |
| screen.season | **Season** — các dịp trong 90 ngày tới. Vào khi chuẩn bị mùa lễ. | `/season` | `messages/vi/season.json:4`; `app/(pages)/season/page.tsx:17-29` |
| screen.seasonDetail | **Một dịp** — phần A và phần B của dịp. Mở từ Season hoặc bảng **Ưu tiên mùa sắp tới** trên Dashboard. | — (mở từ `/season`) | `app/(pages)/season/[slug]/page.tsx:55-80`; `components/features/season/season-panel.tsx:118,130`; `messages/vi/season.json:17` |
| screen.mismatches | **Sản phẩm lệch nguồn** — sản phẩm không khớp giữa trang live, Shopify và Odoo. | `/mismatches` | `messages/vi/mismatches.json:2-3` |
| screen.imageCheck | **Kiểm tra ảnh** — so ảnh với tên, mô tả, Cover/Inside và cấu hình. | `/image-check` | `messages/vi/image-check.json:2-3` |
| screen.reports | **Báo cáo** — tải Excel theo bộ lọc, xem dòng bị báo quy tắc sai. | `/reports` | `messages/vi/reports.json:2-3` |
| screen.rulesProductTypes | **Quy tắc › Hồ sơ sản phẩm** — quy tắc của từng cấu hình: cách tính giá, mẫu tên, Cover/Inside. | `/rules` | `messages/vi/rules.json:5,27-34`; `app/(pages)/rules/page.tsx:43-80`; E2E `rules-browser.spec.ts:11-29` |
| screen.rulesCatalog | **Quy tắc › Danh mục quy tắc** — mọi quy tắc theo nhóm: Giá, Tên, Mô tả, Mùa vụ, Ảnh… | `/rules/catalog` | `messages/vi/rules.json:6,163-170`; `app/(pages)/rules/catalog/page.tsx:25-52`; E2E `rules-browser.spec.ts:44` |
| screen.rulesShared | **Quy tắc › Cấu hình chung** — thiết lập dùng chung như ngưỡng, chính tả, người nhận, cột Odoo. | `/rules/shared` | `messages/vi/rules.json:7,197-206`; `app/(pages)/rules/shared/page.tsx:18-35` |
| screen.rulesHistory | **Quy tắc › Lịch sử** — lỗi quy tắc hiện tại, giá trị Odoo mới, ai đổi quy tắc gì và khi nào. | `/rules/history` | `messages/vi/rules.json:8,65,67`; `messages/vi/odoo-values.json:28`; `app/(pages)/rules/history/page.tsx:29-31,55-63`; E2E `rules-browser.spec.ts:56` |
| screen.sources | **Nguồn dữ liệu · Jobs** — nạp file Odoo, chạy job, xem lịch sử job và log chặn 429. Vào đầu ngày và khi job lỗi. | `/sources` | `messages/vi/sources.json:2-3,13-16,24,58,99`; `app/(pages)/sources/page.tsx:47-63` |
| screen.settings | **Cài đặt** — cấu hình đang dùng (chỉ xem) và sao lưu. | `/settings` | `messages/vi/settings.json:2-3,27-29`; `app/(pages)/settings/page.tsx` |

## (c) Ý nghĩa nhãn

Tên nhãn kết quả/review lấy lại từ `common.status.*` / `common.review.*` (hiện bằng `StatusBadge`/`ReviewBadge`); bản nháp chỉ viết phần giải thích sau dấu "—".

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| glossary.status.PASS | **Đạt** — đúng quy tắc. | — | `messages/vi/common.json:3`; `docs/spec/README.md:80` |
| glossary.status.FAIL | **Lỗi** — sai một quy tắc rõ ràng. Sửa trên site hoặc trong Odoo, hoặc báo **Quy tắc sai**. | — | `messages/vi/common.json:4`; `docs/spec/README.md:76`; `messages/vi/dashboard.json:44` ("Sửa trên site hoặc đánh dấu quy tắc sai") |
| glossary.status.MANUAL | **Kiểm thủ công** — app không tự kết luận được; người phải xem. | — | `messages/vi/common.json:5`; `docs/spec/README.md:77`; `messages/vi/dashboard.json:46` |
| glossary.status.NO_REFERENCE | **Thiếu tham chiếu** — chưa có giá chuẩn hay quy tắc cho trường hợp này. Nạp file Odoo mới; vẫn thiếu thì báo lập trình viên. | `/sources` | `messages/vi/common.json:6`; `docs/spec/README.md:78`; `messages/vi/dashboard.json:48` ("Nạp lại file Odoo ở Nguồn dữ liệu") — xem Q5 |
| glossary.status.SKIPPED | **Bỏ qua** — không áp dụng (cấu hình không kiểm tra, đang Flash Sale, không có trong Odoo…). | — | `messages/vi/common.json:7`; `docs/spec/README.md:81` |
| glossary.status.PENDING | **Chờ xử lý** — chưa có kết quả hoặc kết quả đã cũ: quét lại, hoặc chạy Kiểm tra ảnh. Không tính là có vấn đề. | — | `messages/vi/common.json:8`; `docs/spec/README.md:79,84-90`; `docs/spec/05-ket-qua-review-va-done.md:26` |
| glossary.issues | **Có vấn đề** — có ít nhất một dòng Lỗi, Kiểm thủ công hoặc Thiếu tham chiếu. | — | `docs/spec/README.md:83`; `messages/vi/collection-detail.json:22`; `messages/vi/listing.json:28` |
| glossary.review.none | **Chưa review** — chưa ai xem dòng này. | — | `messages/vi/common.json:14`; `docs/spec/05-ket-qua-review-va-done.md:47` |
| glossary.review.OK | **Ổn** — đã xem, chấp nhận được. | — | `messages/vi/common.json:11`; `docs/spec/05-ket-qua-review-va-done.md:48` |
| glossary.review.NEEDS_FIX | **Cần sửa** — cần sửa trên site hoặc trong Odoo. | — | `messages/vi/common.json:12`; `docs/spec/05-ket-qua-review-va-done.md:49` |
| glossary.review.FIXED | **Đã sửa** — sửa xong, chờ lần quét sau; không ai phải làm gì thêm. | — | `messages/vi/common.json:13`; `lib/ui/review-meta.ts:16`; `docs/spec/05-ket-qua-review-va-done.md:50` |
| glossary.resultChanged | **Kết quả đã đổi từ lúc review** — xem lại dòng đó và chọn review lại. | — | `messages/vi/common.json:15`; E2E `collection-review.spec.ts:59-65`; `docs/spec/05-ket-qua-review-va-done.md:61` |
| glossary.fixedStillFailing | **Đã đánh dấu Đã sửa nhưng lần check mới vẫn lỗi** — kiểm tra lại trên site. | — | `messages/vi/listing.json:50`; `messages/vi/product-detail.json:6`; `docs/spec/05-ket-qua-review-va-done.md:62` |
| glossary.ruleWrong | **Đã báo quy tắc sai** — dòng này nằm trong danh sách ở **Báo cáo**. | `/reports` | `messages/vi/listing.json:51`; `messages/vi/reports.json:31`; `app/(pages)/reports/page.tsx:32` |
| glossary.done | **Done lúc …** — đã xem xong, không kiểm tra lại tới khi nội dung đổi. | — | `messages/vi/listing.json:79`; `docs/spec/05-ket-qua-review-va-done.md:67,75` |
| glossary.reopened | **Đã đổi từ khi Done ngày …** — sản phẩm được mở lại; phần sau ghi thay đổi (tiếng Anh, ví dụ price $19 → $24). | — | `messages/vi/listing.json:80`; E2E `done-reopen.spec.ts:40`; `lib/signoff/diff.ts:2` |
| glossary.freshness.missing | **…: chưa có dữ liệu** — nguồn đó chưa nạp lần nào. | — | `messages/vi/common.json:26`; `components/status/data-freshness.tsx:26-32` |
| glossary.freshness.stale | **… (đã cũ)** — Catalog và Link trang chủ quá 24 giờ, Odoo quá 14 ngày, Lịch lễ quá 7 ngày. | `/` | `messages/vi/common.json:28`; `components/features/dashboard/data-age-bar.tsx:24` (24 giờ, mặc định), `:25` (`24 * 14`), `:26` (24 giờ), `:27` (`24 * 7`); `components/status/data-freshness.tsx:22,34` |
| glossary.scanAge | **Chưa quét** / **… · cũ** ở cột **Lần quét cuối** — chưa quét lần nào, hoặc lần quét gần nhất đã hơn 24 giờ. | — | `messages/vi/common.json:31-32`; `components/status/scan-age.tsx:19,31,36`; `messages/vi/collections.json:23` |
| glossary.jobStatus | **Đang chờ** · **Đang chạy** · **Hoàn tất** · **Thất bại** — trạng thái của một job. | `/sources` | `messages/vi/sources.json:85-90`; `messages/vi/common.json:63-68` |
| glossary.english | Lý do, văn bản quy tắc và chi tiết lỗi giữ tiếng Anh. | — | `lib/ui/status-meta.ts:17`; `messages/vi/rules.json:3`; `messages/vi/errors.json:20` |

## (d) Khi gặp sự cố trên giao diện

Chỉ gồm sự cố thấy được trong app. Cài đặt, cổng bận, khôi phục sao lưu… để ở README.

| Mục | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|
| problem.blocked | **Thấy:** băng **lovepop.com đang chặn công cụ (HTTP 429)** ở đầu trang (lần chặn gần nhất chưa quá 1 giờ). **Làm:** quét online lúc này sẽ thất bại; quét bằng dữ liệu đã tải: tích ô **Offline (dùng cache)** cạnh nút **Quét** ở Nguồn dữ liệu · Jobs, hoặc bấm **Quét offline (dùng cache)** trong một collection. Hoặc đợi rồi thử lại, và đừng quét online từ công cụ khác cùng lúc. Chặn kéo dài thì bấm **Xem log**, rồi **Tải log để gửi IT**. | `/sources#rate-limits` | `messages/vi/sources.json` (`scan.offline`, `scan.submit`, `rateLimitBanner.viewLog`); `messages/vi/collection-detail.json` (`actions.scanOffline`); 02/12: nêu đúng ô Offline theo người dùng |
| problem.jobQueued | **Thấy:** job đứng mãi ở **Đang chờ worker nhận job**. **Làm:** phần chạy job nền đang tắt; báo người phụ trách bật lại app. | — | `messages/vi/common.json:64`; 02/12: bỏ nhắc .bat theo người dùng |
| problem.offline | **Thấy:** **Không kết nối được tới máy chủ…** **Làm:** app đang tắt hoặc mất kết nối; báo người phụ trách bật lại app, rồi tải lại trang. | — | `messages/vi/errors.json:26`; 02/12: bỏ nhắc .bat theo người dùng |
| problem.jobFailed | **Thấy:** job **Thất bại** kèm một dòng lỗi tiếng Anh. **Làm:** bị chặn 429 thì làm như mục trên; lỗi khác thì chạy lại một lần, vẫn lỗi thì gửi dòng lỗi cho lập trình viên. | `/sources` | `messages/vi/common.json:67,71`; `components/jobs/job-progress.tsx:62-66`; `components/jobs/job-result-block.tsx:13-45`; `messages/vi/sources.json:58,69`; E2E `jobs-offline-429.spec.ts:31-32`, `odoo-upload.spec.ts:38-39` |
| problem.rulesInvalid | **Thấy:** băng **Quy tắc đang có lỗi, quét và kiểm tra tạm dừng**, nút quét bị khoá. **Làm:** chép phần **Chi tiết lỗi** gửi lập trình viên; quét lại sau khi quy tắc được sửa. | `/rules/history` | `components/features/shared/rule-status.tsx:22,25-33`; `components/features/shared/job-launcher.tsx:44,66,70`; `messages/vi/errors.json:19-22`; `messages/vi/rules.json:67`; `docs/spec/05-ket-qua-review-va-done.md:16` |
| problem.rulesStale | **Thấy:** trang Quy tắc báo **Đang hiện quy tắc tốt gần nhất, kiểm tra tạm dừng**. **Làm:** lần cập nhật quy tắc mới bị lỗi; app tạm dừng quét nhưng vẫn nạp được file Odoo. Báo lập trình viên, gửi kèm các dòng lỗi trong khung. | `/rules` | `components/features/rules-reports/rules-page-state.ts:6,32`; `components/features/rules-reports/rules-state-banner.tsx:14-24`; `messages/vi/rules.json:12,15`; `lib/rules/load-all-rules.ts:5-10`; `lib/rules/app-rule-source.ts:11-13`; `app/(pages)/sources/page.tsx:49` (form Odoo không bị khoá) |
| problem.odooRefused | **Thấy:** **Chỉ nhận file Excel .xlsx…**, **File rỗng.**, **File lớn hơn 50 MB.**, hoặc file có nhãn **Bị từ chối**. **Làm:** xuất lại file đầy đủ từ Odoo rồi tải lên lại; trong lúc đó app vẫn dùng dữ liệu Odoo cũ. | `/sources#odoo-upload` | `messages/vi/sources.json:41-43,49`; `components/features/sources/odoo-upload-form.tsx:14,22-27`; `lib/jobs/odoo-upload.ts:11`; E2E `odoo-upload.spec.ts:29-40`; giữ dữ liệu cũ: `lib/scan/odoo-load.ts:103-105` (chỉ thay sau khi đọc file xong), `docs/spec/01-du-lieu-dau-vao.md:113-114` |
| problem.odooNewValues | **Thấy:** **Odoo có … giá trị chưa có trong quy tắc**. **Làm:** bấm **Xem đủ ở Quy tắc › Lịch sử**, rồi báo lập trình viên bổ sung quy tắc. | `/rules/history` | `messages/vi/odoo-values.json:23-25`; `components/features/dashboard/unknown-odoo-values-banner.tsx:10-30`; `app/(pages)/rules/history/page.tsx:56` — xem Q5 |
| problem.staleData | **Thấy:** Odoo **(đã cũ)** hoặc **chưa có dữ liệu**, hoặc **Lịch lễ cũ**. **Làm:** nạp file Odoo mới; với lịch lễ, bấm **Làm mới lịch lễ**. | `/sources` | `components/features/dashboard/data-age-bar.tsx:25,27`; `components/features/season/season-panel.tsx:78,86-88`; `messages/vi/season.json:19-22`; `lib/season/holidays.ts:74` (7 ngày) |
| problem.imageImportRefused | **Thấy:** **Nhập thất bại: file bị từ chối cả file…** **Làm:** nhờ Claude Code sửa các lỗi được liệt kê, rồi bấm **Nhập kết quả** lại. | `/image-check` | `messages/vi/image-check.json:92,98`; E2E `image-check.spec.ts:44-58` |
| problem.saveFailed | **Thấy:** **Không lưu được review** hoặc **Chưa lưu được, nội dung vẫn còn trong ô.** **Làm:** bấm ra ngoài ô hoặc chọn lại để thử lại. | — | `messages/vi/common.json:17,98`; `components/features/shared/autosave-note.tsx:24-27`; `components/status/review-status-select.tsx:13,36-41` |
| problem.loadProblem | **Thấy:** **Không đọc được dữ liệu** hoặc **Có lỗi khi hiển thị trang**. **Làm:** tải lại trang (hoặc bấm **Thử lại**); vẫn lỗi thì gửi câu lỗi trên trang cho lập trình viên. | — | `messages/vi/errors.json:3-4,7,16`; `components/features/shared/load-problem.tsx:11-21`; `app/error.tsx:18-19` |

## Câu hỏi cho chủ dự án

Không còn câu nào đánh dấu "?" trong bảng; dưới đây là các chỗ tôi phải tự chọn cách viết.

- **Q1 · Bước 1b (Làm mới catalog).** Code chỉ cho thấy Dashboard đánh dấu Catalog "(đã cũ)" sau 24 giờ và đặt nút **Làm mới catalog** cạnh đó; không có quy định phải làm mới mỗi ngày. Giữ bước 1b hay bỏ?
- **Q2 · Gọi ai khi có lỗi.** Giao diện đang dùng ba cách gọi: "người phụ trách" (`errors.json:4,11`), "lập trình viên" (`rules.json:15-16`), "IT" (`sources.json:6,101`). Nháp dùng "lập trình viên" (như README tiếng Việt), riêng log 429 giữ "IT" vì nút ghi vậy. Chọn một cách gọi?
- **Q3 · "Đừng quét online từ công cụ khác cùng lúc".** README nói câu này cho thời gian chạy song song với công cụ cũ (`README.md:34,87`). Không được nhắc tên công cụ cũ nên nháp viết "công cụ khác". Sau khi chuyển hẳn sang app mới thì bỏ vế này?
- **Q4 · Chữ "HTTP 429" / "429".** Đây là mã lỗi, nhưng là chữ thật trên băng cảnh báo và tên log trên giao diện, nên nháp giữ để Vi nhận ra. Đồng ý?
- **Q5 · Thiếu tham chiếu / giá trị Odoo mới → "báo lập trình viên bổ sung quy tắc".** Trang Quy tắc hiện chỉ xem (sửa quy tắc trên giao diện để sau). Đây là lời khuyên, không phải hành vi trong code. Đồng ý?
- **Q6 · Số 10 bản sao lưu.** Là mặc định trong code (`lib/migrate/backup.ts:13`), đổi được bằng cấu hình máy. Giữ con số hay viết "các bản mới nhất" như giao diện (`settings.json:28`)?
- **Q7 · Để ở README, không đưa vào app:** cài một lần, cổng 3000 bận, "Another worker is already running", khôi phục sao lưu, database "incompatible schema" — các lỗi này không hiện trong app (đúng Key Insights của phase 02). Xác nhận?
- **Q8 · Độ dài.** Khoảng 1.600 tiếng, ≈ 5 phút. Bản đầu dài ≈ 2.200 tiếng, tôi đã gộp `problem.pageError` vào `problem.loadProblem`, bỏ `screen.shell` (ô mở collection đã nằm ở bước 2; nút **Ngôn ngữ** không cần giải thích) và `glossary.seasonList` ("Cũ hơn 24 giờ" / "(xấp xỉ)" ở trang mùa, `season.json:37-38,66`). Muốn ngắn nữa thì bỏ tiếp: `step1b`, `glossary.english`, `side.mismatches` (trùng `screen.mismatches`).
- **Q9 · Bỏ ra khỏi nháp (đủ bằng chứng nhưng chưa đáng chỗ):** câu "Sản phẩm này không có trong file Odoo đang nạp (hoặc chưa khớp SKU)." ở trang sản phẩm (`product-detail.json:35`, chưa chắc nên khuyên làm gì); thông báo "Đang có job #… cùng loại, theo dõi job đó" (chỉ là thông tin); câu "Đang hiện mọi collection đã publish vì chưa đọc danh sách…" ở Collections (câu đó đã tự nói cách làm, `collections.json:6`); các dòng đạt được gộp lại trong bảng (giao diện tự ghi "bấm để hiện", `listing.json:55`); bảng độ chính xác theo phiên bản prompt ở Kiểm tra ảnh; công dụng cụ thể của **Kiểm tra truy cập lovepop.com** (chưa đọc kỹ job này nên không mô tả); "Done áp dụng cho mọi collection có sản phẩm" (`docs/spec/05:67`, đúng nhưng cắt cho gọn).
- **Q10 · Trang một collection không có mô tả dưới tiêu đề.** `app/(pages)/collections/[handle]/page.tsx:39-43` không truyền `description` cho PageHeader. Guard mô tả trang ở phase 04 sẽ bắt chỗ này; cần chốt có miễn cho trang chi tiết không (trang sản phẩm và trang dịp có mô tả dạng số liệu).

## Chỗ bảng trong spec phase 02 lệch so với code

1. **(d) dòng "RULES_STALE" — "Vẫn dùng được với quy tắc cũ" là sai.** Khi bản nhập quy tắc lỗi, app **tạm dừng mọi job kiểm tra** (quét, check, làm mới mùa) để không chấm theo quy tắc cũ; chỉ xem quy tắc và nạp Odoo là còn chạy. Bằng chứng: `messages/vi/rules.json:12,15`; `lib/rules/load-all-rules.ts:5-10`; `lib/rules/app-rule-source.ts:11-13`. Trên giao diện, nút **Làm mới catalog**/**Làm mới lịch lễ** cũng bị khoá vì trang truyền cùng `jobDisabledReason` (`app/(pages)/sources/page.tsx:56-57`, `components/features/dashboard/data-age-bar.tsx:32`), dù tầng job cho phép chúng — nháp không hứa hai nút này còn bấm được.
2. **(d) dòng 429:** đúng cửa sổ 1 giờ (`components/features/sources/rate-limit-banner.tsx:9`), nhưng băng nằm ở layout nên hiện **trên mọi trang** (`app/layout.tsx:28`), không chỉ ở Nguồn dữ liệu. Cột "Làm gì" của spec nhắc tên công cụ cũ — phải đổi chữ (luật không nhắc tên đó trên giao diện).
3. **(a) bước 4:** `ProductDoneCell` nằm ở `components/features/listing/product-done-cells.tsx`, không ở `product-header-cells.tsx`; dòng "Đã đổi từ khi Done" thì đúng ở `components/features/listing/product-header-cells.tsx:120-124`.
4. **(a) bước 3:** `components/features/shared/autosave-note*` chỉ có một file `autosave-note.tsx`.
5. **Key Insights "`/rules` … chờ UI 10":** đã lỗi thời — 4 trang con có thật (`/rules`, `/rules/catalog`, `/rules/shared`, `/rules/history`), nháp mô tả cả 4.
6. **(c) "Odoo cũ sau 14 ngày":** đúng số (`components/features/dashboard/data-age-bar.tsx:25`), nhưng mốc tính là thời gian lưu của file Odoo đang dùng (`lib/sources/odoo-file.ts:56`, thời gian sửa file); với file tải lên thì xấp xỉ lúc tải lên, không phải ngày xuất ghi trong tên file. Nháp viết chung "Odoo quá 14 ngày".
7. **Ngoài bảng spec, tài liệu nguồn lệch code:** `docs/spec/01-du-lieu-dau-vao.md:121` ghi giới hạn tải lên 100 MB; code và giao diện là **50 MB** (`components/features/sources/odoo-upload-form.tsx:14`, `lib/jobs/odoo-upload.ts:11`). Nháp theo code.
8. **Cho phase 04 (không thuộc phase 02 nhưng đụng tới):** phase-04 ghi thêm khoá `nav.guide` vào `shell.json`, nhưng nhãn nav hiện lấy từ `shell.sections.<key>` (`lib/ui/nav-items.ts:14-15`, `messages/vi/shell.json:11-22`) → khoá đúng là `shell.sections.guide`, và `NavKey` cần thêm `'guide'`.

## Chữ giao diện phase 04 nên lấy lại từ khoá có sẵn

Không chép lại chữ, dùng khoá (chữ nằm giữa câu thì dùng `t.rich`/tham số):

| Khoá | Chữ vi hiện tại | Dùng ở mục |
|---|---|---|
| `common.status.{PASS,FAIL,MANUAL,NO_REFERENCE,SKIPPED,PENDING}` | Đạt, Lỗi, Kiểm thủ công, Thiếu tham chiếu, Bỏ qua, Chờ xử lý | glossary.status.* |
| `common.review.{OK,NEEDS_FIX,FIXED,none}` | Ổn, Cần sửa, Đã sửa, Chưa review | step3, glossary.review.* |
| `common.review.resultChanged` | Kết quả đã đổi từ lúc review | glossary.resultChanged |
| `common.freshness.{missing,stale}` | "{label}: chưa có dữ liệu", "… (đã cũ)" | glossary.freshness.*, problem.staleData |
| `common.scanAge.{never,stale}` | Chưa quét, "{age} · cũ" | glossary.scanAge |
| `common.job.status.queued` | Đang chờ worker nhận job | problem.jobQueued |
| `sources.jobStatus.{queued,running,done,failed}` | Đang chờ, Đang chạy, Hoàn tất, Thất bại | glossary.jobStatus, step1, problem.jobFailed |
| `shell.sections.{dashboard,collections,season,mismatches,sources,imageCheck,rules,reports,settings}` | Dashboard, Collections, Season, Sản phẩm lệch nguồn, Nguồn dữ liệu · Jobs, Kiểm tra ảnh, Quy tắc, Báo cáo, Cài đặt | (a), (b) |
| `shell.openCollection.label` | Mở collection theo URL hoặc handle | step2 |
| `sources.odoo.title`, `sources.upload.submit`, `sources.imports.rejected` | File Odoo, Tải lên và kiểm tra, Bị từ chối | step1, problem.odooRefused |
| `sources.upload.problem.{notXlsx,empty,tooLarge}` | Chỉ nhận file Excel .xlsx (bản xuất từ Odoo)., File rỗng., File lớn hơn {mb} MB. | problem.odooRefused |
| `sources.jobs.refreshHolidays` (= `season.panel.refresh`), `season.panel.staleTitle` | Làm mới lịch lễ, Lịch lễ cũ | problem.staleData |
| `sources.rateLimitBanner.{title,viewLog}`, `sources.rateLimits.download` | lovepop.com đang chặn công cụ (HTTP 429), Xem log, Tải log để gửi IT | problem.blocked |
| `dashboard.dataAge.{catalog,refreshCatalog}` | Catalog, Làm mới catalog | step1b |
| `dashboard.exportAll` | Xuất Excel mọi collection đã quét | step5 |
| `collectionDetail.actions.{scan,rescan,scanOffline,export,doneAllPass}` | Quét collection, Quét lại collection, Quét offline (dùng cache), Xuất Excel, Done mọi sản phẩm PASS ({shown}) | step2, step2b, step4, step5, problem.blocked |
| `listing.columns.review` | Review | step3 |
| `listing.filters.{issues,showDone}` | Chỉ sản phẩm có vấn đề, Hiện sản phẩm đã Done | step3b, step4 |
| `listing.table.reviewAction` | Review: {status} ({shown} dòng) | step3 |
| `listing.done.{button,undo}`, `listing.product.{doneAt,reopened}` | Done, Hoàn tác Done, Done lúc {at}, Đã đổi từ khi Done ngày {day}: … | step4, step4b, glossary.done, glossary.reopened |
| `listing.check.{fixedButFailing,ruleWrong}`, `productDetail.checks.columns.ruleWrong` | Đã đánh dấu Đã sửa nhưng lần check mới vẫn lỗi, Đã báo quy tắc sai, Quy tắc sai | step3b, glossary.*, screen.productDetail |
| `season.detail.refresh`, `season.panel.title` | Làm mới danh sách và check, Ưu tiên mùa sắp tới | side.season, screen.seasonDetail |
| `imageCheck.prepare.submit`, `imageCheck.grade.copy`, `imageCheck.import.{submit,refused}`, `imageCheck.feedback.verdict.{correct,incorrect}` | Chuẩn bị, Sao chép, Nhập kết quả, Nhập thất bại: …, Đúng, Sai | side.imageCheck, problem.imageImportRefused |
| `rules.tabs.{productTypes,catalog,shared,history}`, `rules.state.staleTitle` | Hồ sơ sản phẩm, Danh mục quy tắc, Cấu hình chung, Lịch sử, Đang hiện quy tắc tốt gần nhất, kiểm tra tạm dừng | side.rules, screen.rules*, problem.rulesStale |
| `errors.rules.{noticeTitle,detailsLabel}` | Quy tắc đang có lỗi, quét và kiểm tra tạm dừng; Chi tiết lỗi | problem.rulesInvalid |
| `errors.client.network`, `errors.load.title`, `errors.app.{title,retry}` | Không kết nối được tới máy chủ…, Không đọc được dữ liệu, Có lỗi khi hiển thị trang, Thử lại | problem.offline, problem.loadProblem |
| `common.review.saveFailed`, `common.autosave.failed` | Không lưu được review, Chưa lưu được, nội dung vẫn còn trong ô… | problem.saveFailed |
| `odooValues.banner.{title,link}` | Odoo có {shown} giá trị chưa có trong quy tắc, Xem đủ ở Quy tắc › Lịch sử | problem.odooNewValues |
| `reports.ruleWrong.title` | Quy tắc sai | side.reports |
| `settings.backup.button` | Sao lưu database ngay | side.backup |
