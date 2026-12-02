# Nháp trang con hướng dẫn — nhóm B (vi)
- **Trạng thái:** Duyệt 02/12 (người dùng duyệt cả 4 nhóm; câu trả lời ghi ở cuối từng câu hỏi)
- **Nguồn:** commit `4d26522` của pdp-audit-web (nhánh `main`). Lúc đọc, cây làm việc có sửa dở của phiên khác chỉ ở phần sửa quy tắc (`lib/rules/**`, `messages/{vi,en}/index.ts`, các file `messages/*/rules-*.json` mới); không file nào được dẫn dưới đây đang sửa dở. Đã mở 4 màn trên dev server (dữ liệu dev, chỉ GET): `/`, `/season`, `/season/christmas`, `/season/kwanzaa`, `/season/hanukkah`, `/mismatches`.
- **Độ dài** (âm tiết cột "Chữ người đọc thấy", chưa tính tên render từ khoá): dashboard ~1.350 (≈ 4,5 phút) · season ~650 (≈ 2 phút) · season-detail ~670 (≈ 2 phút) · mismatches ~450 (≈ 1,5 phút). Mục tiêu ≤ 1.500/trang con.
- **Cách đọc:** như mẫu phase 06. Cột "Nhãn UI (khoá)" là tên đúng trên màn; phase 11 render tên bằng khoá đó rồi nối phần giải thích. Dòng không có khoá (`—`) thì câu tự đứng. Đường dẫn ở cột Đối chiếu tính từ `pdp-audit-web/`.

## dashboard — Dashboard

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `dashboard.title` | (h1 "Hướng dẫn: Dashboard") | — | `messages/vi/dashboard.json:2` |
| description | — | Mỗi khối trên Dashboard cho biết gì, con số đếm cái gì, nút nào làm gì và gặp tình huống lạ thì làm gì. | — | Theo §9; phase 06 §2 |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Dashboard là trang đầu tiên khi mở app: dữ liệu đã cũ chưa, còn bao nhiêu sản phẩm cần xử lý, collection nào nhiều lỗi, mùa nào sắp tới. Vào đầu ngày, sau khi nạp file Odoo mới ở <b>Nguồn dữ liệu · Jobs</b>. | `/sources` | `app/(pages)/page.tsx:49-73`; `messages/vi/dashboard.json:3`; `messages/vi/shell.json:16` (`shell.sections.sources`) |
| next | — | Từ đây bấm vào con số hoặc ô collection để đi tới đúng chỗ cần làm: <b>Collections</b>, một collection, <b>Kiểm tra ảnh</b> hoặc một dịp ở <b>Season</b>. | — | `components/features/dashboard/todo-queue.tsx:32,40,48,55`; `collection-heatmap.tsx:77`; `components/features/season/season-panel.tsx:118`; `messages/vi/shell.json:13,14,17` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| dataAge | `dashboard.dataAge.region` | Dải đầu trang: mỗi nguồn dữ liệu được cập nhật cách đây bao lâu, kèm nút <b>Làm mới catalog</b>. Nguồn nào cũ thì hiện thêm chữ "(đã cũ)" trên nền màu (xem mục Con số). | `#numbers` | `components/features/dashboard/data-age-bar.tsx:16-35`; `messages/vi/dashboard.json:7,15`; E2E `dashboard.spec.ts:12-19` |
| ageCatalog | `dashboard.dataAge.catalog` | Lần cuối app đọc toàn bộ sản phẩm đang bán trên lovepop.com. Dòng "Catalog: … sản phẩm" bên cạnh là số sản phẩm đọc được lần đó. | — | `data-age-bar.tsx:24,28`; `lib/views/data-status.ts:64-66`; `messages/vi/dashboard.json:13` |
| ageOdoo | `dashboard.dataAge.odooWithSource {source: …}` | Tuổi của file Odoo đang dùng, trong ngoặc là tên file đó. | `/sources#odoo-upload` | `data-age-bar.tsx:25`; `lib/sources/odoo-file.ts:55-57` (ngày = lúc file được lưu); `messages/vi/dashboard.json:10` |
| ageLinks | `dashboard.dataAge.homeLinks` | Lần cuối app đọc trang chủ lovepop.com để biết collection nào đang có link (menu, chân trang, thân trang). Collection có link mới được coi là "đang bán". | — | `data-age-bar.tsx:26`; `lib/scan/site-links.ts:20-41`; `docs/business-rules/SEASONS.md` (Part A, "active on the site") |
| ageHolidays | `dashboard.dataAge.holidays` | Lần cuối app lấy ngày các dịp lễ từ lịch trên mạng. | `/guide/season` | `data-age-bar.tsx:27`; `lib/season/holidays.ts:24-60` |
| rulesModified | `dashboard.dataAge.rulesModified {at: 2026-12-02 00:49}` | Lần gần nhất quy tắc được thay đổi. | `/rules/history` | `data-age-bar.tsx:18,29`; `lib/views/data-status.ts:54-59` |
| newOdooValues | `odooValues.banner.title {shown: 3}` | Băng vàng chỉ hiện khi lần nạp Odoo gặp giá trị mới mà quy tắc chưa biết (ví dụ một license mới). Hiện tối đa 3 câu, mỗi câu nói giá trị nào và bao nhiêu sản phẩm đang có. | `/guide/rules#history` | `components/features/dashboard/unknown-odoo-values-banner.tsx:11,24-25,30-47`; `lib/views/unknown-odoo-values-read-model.ts:25-27`; `messages/vi/odoo-values.json:23-24` |
| jobStrip | — | Khi có job đang chạy, một thẻ mỏng hiện gần đầu trang với thanh tiến độ và dòng việc đang làm (tiếng Anh). Job xong thì trang tự tải lại số mới và thẻ biến mất. | `/sources` | `components/features/dashboard/job-strip.tsx:13-24,26-30,45-49,77-105`; `messages/vi/common.json:65,69` |
| health | `dashboard.health.title` | Toàn cảnh mọi sản phẩm đã có kết quả kiểm tra: số lớn là tổng, thanh màu chia tổng đó thành 4 nhóm, vòng tròn bên phải là phần trăm không cần xử lý. | `#numbers` | `components/features/dashboard/catalog-health-panel.tsx:42-81`; E2E `dashboard.spec.ts:28-36` |
| reviewTiles | — | Bốn ô cạnh Sức khoẻ catalog đếm kết quả review và Done: <b>Ổn</b>, <b>Đã sửa</b>, <b>Cần sửa</b>, sản phẩm đã Done. | `#numbers` | `components/features/dashboard/review-tiles.tsx:23-68`; `messages/vi/common.json:11-13` |
| heatmap | `dashboard.heatmap.title` | Tối đa 8 ô, mỗi ô một collection đang bán đã quét, xếp theo tỉ lệ sản phẩm có lỗi cao nhất trước. Màu càng đậm, tỉ lệ càng cao. | `#numbers` | `components/features/dashboard/collection-heatmap.tsx:11,21-41,55-99`; `lib/views/dashboard.ts:99` |
| todo | `dashboard.todo.title` | Bốn việc còn phải xem, mỗi dòng một con số; bấm dòng để tới chỗ xử lý (xem mục Nút). | `#controls` | `components/features/dashboard/todo-queue.tsx:20-89`; `messages/vi/dashboard.json:42-49` |
| reopened | `dashboard.reopened.title` | Danh sách sản phẩm đã Done nhưng sau đó nội dung đổi nên tự mở lại: tên sản phẩm, ngày mở lại và những gì đã đổi (tiếng Anh, ví dụ giá cũ → giá mới). Chỉ hiện khi có ít nhất một sản phẩm. | — | `components/features/dashboard/reopened-panel.tsx:9-33`; `lib/signoff/reopen.ts:26-44`; `messages/vi/dashboard.json:52-54` |
| seasons | `season.panel.title` | Các dịp lễ trong 90 ngày tới, mỗi dịp một dòng; khối này giống hệt màn Season, giải thích từng cột ở hướng dẫn Season. | `/guide/season#columns` | `app/(pages)/page.tsx:70-72`; `components/features/season/season-panel.tsx:67-148`; E2E `dashboard.spec.ts:21-26` |
| missingRefs | `dashboard.missingRefs.title` | Mọi trường hợp <b>Thiếu tham chiếu</b> gom theo thứ đang thiếu, để gửi bổ sung một lần thay vì từng sản phẩm. Không tính sản phẩm đã Done. | `#columns` | `components/features/dashboard/missing-references-panel.tsx:14-22`; `lib/views/missing-references.ts:1-2,38`; `messages/vi/common.json:6` |

### columns: Thiếu giá tham chiếu
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colArea | `dashboard.missingRefs.columns.area` | Nhóm check bị thiếu: Price, Name, Description… (tên giữ tiếng Anh). | — | `missing-references-panel.tsx:30,40`; `lib/domain/check-items.ts:65` |
| colMissing | `dashboard.missingRefs.columns.missing` | Thứ đang thiếu, tiếng Anh: cấu hình, kiểu, số cái trong gói, license, nối bằng dấu "·". Không ghép được thì là lý do của dòng check. | — | `missing-references-panel.tsx:41`; `lib/views/missing-references.ts:19-27` |
| colSku | `dashboard.missingRefs.columns.sku` | Số sản phẩm đang thiếu đúng thứ đó; vạch xám cạnh số giúp so nhanh giữa các dòng. Bảng xếp dòng nhiều sản phẩm nhất lên đầu. | — | `missing-references-panel.tsx:42`; `components/features/shared/magnitude-count.tsx:1-15`; `lib/views/missing-references.ts:46,50`; E2E `dashboard.spec.ts:46` |
| colSitePrices | `dashboard.missingRefs.columns.sitePrices` | Các giá đang bán trên site của những sản phẩm đó, kèm số sản phẩm mỗi giá, ví dụ "$19 ×2". | — | `missing-references-panel.tsx:43`; `lib/views/missing-references.ts:47,52` |
| colExamples | `dashboard.missingRefs.columns.examples` | Tối đa 4 SKU làm ví dụ; bấm để mở trang sản phẩm trên lovepop.com ở thẻ mới. | — | `missing-references-panel.tsx:44-52`; `lib/views/missing-references.ts:48` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| exportAll | `dashboard.exportAll` | Tải một file Excel gồm mọi dòng check của mọi collection đã quét, không lọc. Xong thì báo Đã tải kèm tên file; cần lọc hay phạm vi khác thì dùng <b>Báo cáo</b>. | `/reports` | `app/(pages)/page.tsx:46`; `app/api/export/route.ts:2-4,36-38`; `components/features/shared/excel-download-link.tsx:20-52`; `messages/vi/common.json:102`; `messages/vi/shell.json:19`; E2E `export.spec.ts` |
| refreshCatalog | `dashboard.dataAge.refreshCatalog` | Đọc lại danh sách collection, link trên trang chủ và toàn bộ sản phẩm đang bán trên lovepop.com. Tiến độ hiện ngay dưới nút; xong thì trang tự cập nhật. | — | `data-age-bar.tsx:32`; `worker/jobs/catalog.ts:1-3,17-23`; `lib/scan/catalog.ts:27,47` (`refreshCollections` gọi `refreshSiteLinks`); `components/features/shared/job-launcher.tsx:31-35` |
| jobAttached | `common.job.attached {id: 12}` | Bấm nút khi đã có job cùng loại và cùng tham số đang chạy thì app không tạo job mới mà theo dõi job đó. | — | `components/features/shared/job-launcher.tsx:33,53-55`; `messages/vi/common.json:79` |
| healthLegend | `dashboard.health.buckets.fail` | Mỗi mục chú thích dưới thanh màu là một link: <b>Có lỗi</b> và <b>Còn kiểm thủ công</b> mở Collections chỉ hiện collection đã quét; <b>Chỉ thiếu tham chiếu</b> cuộn xuống bảng Thiếu giá tham chiếu. Mục có số 0 không bấm được. | `/collections` | `catalog-health-panel.tsx:11,21-38,99-112`; `messages/vi/dashboard.json:21-24`; `messages/vi/collections.json:14` |
| heatCell | — | Bấm một ô collection để mở collection đó, đã lọc sẵn <b>Kết quả</b> = <b>Lỗi</b>. | — | `collection-heatmap.tsx:76-78`; `messages/vi/listing.json:19`; `messages/vi/common.json:4` |
| allCollections | `dashboard.heatmap.allCollections {shown: 132}` | Mở Collections; con số là số collection đang có link trên trang chủ. Chưa đọc trang chủ lần nào thì là mọi collection đã publish. | `/collections` | `collection-heatmap.tsx:44-53`; `lib/views/dashboard.ts:100` |
| todoFail | `dashboard.todo.fail` | Mở Collections chỉ hiện collection đã quét, để chọn collection có lỗi mà xử lý. | `/collections` | `todo-queue.tsx:28-34`; `messages/vi/dashboard.json:43-44` |
| todoManual | `dashboard.todo.manual` | Như trên, cho các dòng app không tự kết luận được. | `/collections` | `todo-queue.tsx:36-42`; `messages/vi/dashboard.json:45-46` |
| todoNoRef | `dashboard.todo.noReference` | Cuộn xuống bảng Thiếu giá tham chiếu cuối trang. | `#blocks` | `todo-queue.tsx:44-50`; `missing-references-panel.tsx:22` (`id="missing-references"`) |
| todoImages | `dashboard.todo.pendingImages` | Mở màn Kiểm tra ảnh. | `/image-check` | `todo-queue.tsx:52-58` |
| reopenedLink | — | Bấm tên sản phẩm trong Done bị mở lại vì site đổi để mở trang sản phẩm đó, xem lại rồi bấm <b>Done</b> lần nữa; sản phẩm rời danh sách này. | — | `reopened-panel.tsx:23`; `lib/signoff/done.ts:59` (Done lại xoá dấu mở lại); `messages/vi/listing.json:83` |
| odooValuesLink | `odooValues.banner.link` | Mở danh sách đủ ở trang Quy tắc. Sau đó báo lập trình viên bổ sung quy tắc cho giá trị mới. | `/rules/history` | `unknown-odoo-values-banner.tsx:45-47`; `messages/vi/guide.json` (`problems.odooNewValues.action`, đã duyệt 02/12) |
| seasonRefresh | `season.panel.refresh` | Nút của khối Ưu tiên mùa sắp tới; xem hướng dẫn Season. | `/guide/season#controls` | `season-panel.tsx:78,84` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stale | `common.freshness.stale {label: Catalog, age: …}` | Catalog và Link trang chủ cũ khi quá 24 giờ; Odoo khi quá 14 ngày; Lịch lễ khi quá 7 ngày (168 giờ). Chưa nạp lần nào thì sau tên nguồn ghi "chưa có dữ liệu". | — | `data-age-bar.tsx:24-27` (24 giờ mặc định, `24 * 14`, `24 * 7`); `components/status/data-freshness.tsx:22,26-34`; `messages/vi/common.json:26-28` |
| audited | `dashboard.health.audited` | Số sản phẩm đã có ít nhất một kết quả kiểm tra, từ mọi lần quét và check, kể cả sản phẩm đã Done. | — | `lib/views/dashboard.ts:85,89`; `lib/views/status-counts.ts:11-20` |
| buckets | `dashboard.health.buckets.clean` | Mỗi sản phẩm rơi vào đúng một nhóm theo thứ tự: có dòng Lỗi → <b>Có lỗi</b>; không thì có dòng Kiểm thủ công → <b>Còn kiểm thủ công</b>; không thì có dòng Thiếu tham chiếu → <b>Chỉ thiếu tham chiếu</b>; còn lại là không cần xử lý. Sản phẩm đã Done luôn tính là không cần xử lý. Bốn nhóm cộng lại đúng bằng số lớn. | — | `lib/views/dashboard-health.ts:1-5,16-26`; `catalog-health-panel.tsx:20`; xem Q1 (câu ghi chú trên màn nói khác) |
| ring | `dashboard.health.ringCaption` | Phần trăm = không cần xử lý chia cho sản phẩm đã kiểm tra, lấy một số lẻ. Còn sản phẩm cần xử lý thì không bao giờ làm tròn lên 100%. | — | `catalog-health-panel.tsx:49-52` |
| reviewRows | `dashboard.tiles.needsFix {status: …}` | Ba ô review đếm dòng check, không đếm sản phẩm: một sản phẩm có 3 dòng Cần sửa tính là 3. Đếm cả dòng của sản phẩm đã Done. | — | `review-tiles.tsx:27-44`; `lib/views/dashboard-health.ts:28-37` (đếm mọi dòng review theo trạng thái); E2E `dashboard.spec.ts:34` |
| doneTile | `dashboard.tiles.done` | Số sản phẩm đang Done (bị mở lại thì không tính) trong các sản phẩm đã kiểm tra. | — | `lib/views/dashboard.ts:95`; `lib/signoff/done.ts:45-48` |
| todoCounts | `dashboard.todo.fail` | Bốn số trong Việc cần làm đếm sản phẩm chưa Done có ít nhất một dòng loại đó. Một sản phẩm có cả Lỗi lẫn Kiểm thủ công được đếm ở cả hai dòng, nên số ở đây có thể lớn hơn số cùng tên ở Sức khoẻ catalog. | — | `lib/views/dashboard.ts:86-92`; `lib/views/dashboard-health.ts:20-22`; dev 02/12: <b>Có dòng Kiểm thủ công</b> 152 so với <b>Còn kiểm thủ công</b> 141 |
| pendingImages | `dashboard.todo.pendingImages` | Sản phẩm chưa Done trong các collection đã quét mà chưa kiểm tra ảnh lần nào, hoặc ảnh hay chữ đã đổi từ lần kiểm tra trước. Cấu hình không kiểm tra thì không tính. | `/guide/image-check` | `lib/views/dashboard.ts:60,78,93`; `lib/views/image-row.ts:1-3,74-93` |
| heatRate | `dashboard.heatmap.cellCount {fail: 4, products: 15}` | Số lớn trong ô = sản phẩm chưa Done có dòng Lỗi chia cho mọi sản phẩm của collection. Màu chia 5 mức: dưới 2%, từ 2%, 4%, 10% và từ 20% trở lên (đậm nhất). Bằng tỉ lệ thì collection nhiều sản phẩm lỗi hơn đứng trước. | — | `collection-heatmap.tsx:21-23,26-41,84-86`; `lib/views/dashboard.ts:72-75`; `messages/vi/dashboard.json:38-39` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| firstUse | `common.freshness.missing {label: Catalog}` | Lần đầu dùng: các nguồn báo chưa có dữ liệu, chưa có ô collection nào (chỉ còn nút xem Collections). Nạp file Odoo ở Nguồn dữ liệu · Jobs, bấm <b>Làm mới catalog</b>, rồi mở collection để quét. | `/sources#odoo-upload` | `collection-heatmap.tsx:57-69`; `data-freshness.tsx:26-32`; `messages/vi/guide.json` (`workflow.step1`, `step1b`, đã duyệt) |
| staleData | `common.freshness.stale {label: Odoo, age: …}` | Odoo cũ: nạp file Odoo mới; Catalog hay Link trang chủ cũ: bấm <b>Làm mới catalog</b>; Lịch lễ cũ: bấm <b>Làm mới lịch lễ</b>. | `/sources#odoo-upload` | `messages/vi/guide.json` (`problems.staleData`, đã duyệt); `worker/jobs/catalog.ts:1-2`; `messages/vi/season.json:19` |
| rulesInvalid | `errors.rules.noticeTitle` | Băng đỏ ở đầu trang, nút <b>Làm mới catalog</b> và <b>Làm mới lịch lễ</b> bị khoá, dưới nút ghi lý do. Chép phần chi tiết lỗi gửi lập trình viên. | `/guide/rules` | `app/(pages)/page.tsx:39-40,48,54,71`; `components/features/shared/rule-status.tsx:22,25-33`; `job-launcher.tsx:44,65-66`; `messages/vi/errors.json:19-21`; `messages/vi/guide.json` (`problems.rulesInvalid`) |
| emptyMissingRefs | `dashboard.missingRefs.empty` | Bảng Thiếu giá tham chiếu không có dòng nào: không có việc gì ở đây. | — | `missing-references-panel.tsx:59-61` |
| hiddenBlocks | — | Băng giá trị Odoo mới, thẻ job đang chạy và Done bị mở lại vì site đổi chỉ hiện khi có nội dung; không thấy là bình thường. | — | `unknown-odoo-values-banner.tsx:23-25`; `job-strip.tsx:77`; `reopened-panel.tsx:12` |
| loadError | `errors.load.title` | Thay cho các khối chỉ còn một dòng lỗi đỏ kèm lý do. Tải lại trang; vẫn lỗi thì gửi câu lỗi cho lập trình viên. | — | `app/(pages)/page.tsx:28-35`; `components/features/shared/load-problem.tsx:11-21`; `messages/vi/guide.json` (`problems.loadProblem`) |
| exportFailed | `common.excel.failed` | Tải Excel lỗi: bấm lại nút một lần nữa. | — | `excel-download-link.tsx:23-24,47-48`; `messages/vi/common.json:103` |

## season — Season

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `season.index.title` | (h1 "Hướng dẫn: Season") | — | `messages/vi/season.json:3` |
| description | — | Bảng các dịp lễ sắp tới: mỗi cột, mỗi con số nghĩa là gì và khi lịch lễ cũ thì làm gì. | — | Theo §9 |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Season liệt kê các dịp lễ trong 90 ngày tới, dịp gần nhất trước, để biết nên kiểm tra sản phẩm của mùa nào trước. Bảng này giống hệt khối <b>Ưu tiên mùa sắp tới</b> trên Dashboard. | `/` | `messages/vi/season.json:4,17`; `app/(pages)/season/page.tsx:16-29`; `components/features/season/load-season.ts:9-15`; `lib/season/holidays.ts:105-121`; `docs/business-rules/SEASONS.md` "Rules" |
| twoParts | — | Mỗi dịp có hai phần: A là các collection đang bán có tên khớp từ khoá của dịp; B là sản phẩm Odoo có dịp này, đang bán trên site, nhưng không nằm trong collection nào của phần A. Một sản phẩm chỉ nằm ở một phần, collection được ưu tiên. | — | `lib/season/seasons.ts:63-77`; `lib/season/part-b.ts:1-2,45-57`; `docs/business-rules/SEASONS.md` "Two parts per occasion" |
| next | — | Bấm tên dịp để mở trang của dịp đó, quét các collection phần A và check phần B. | `/guide/season-detail` | `season-panel.tsx:118,130` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| panel | `season.panel.title` | Khối duy nhất của màn; góc phải tiêu đề ghi số ngày nhìn trước (mặc định 90). | — | `season-panel.tsx:80-85`; `lib/season/panel.ts:53`; `messages/vi/season.json:18` |
| sources | `season.panel.sourcesFetched {sources: Google, calendar rules; day: 2026-11-27}` | Ngày lễ lấy từ đâu và lấy ngày nào. "calendar rules" là các dịp app tự tính theo luật lịch, không cần mạng. | — | `season-panel.tsx:74,91-93`; `lib/season/panel.ts:51`; `docs/business-rules/SEASONS.md` "Date sources actually used" |
| undated | `season.panel.undated` | Dòng dưới bảng, chỉ hiện khi có dịp không nguồn nào trả ngày cho năm nay hay năm sau. App không đoán ngày cho các dịp này. | — | `season-panel.tsx:141-145`; `lib/season/holidays.ts:109-120`; `docs/business-rules/SEASONS.md` ("Don't guess") |

### columns: Ưu tiên mùa sắp tới
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colOccasion | `season.panel.columns.occasion` | Tên dịp như trong Odoo (tiếng Anh); nếu lịch gọi khác thì tên lịch nằm trong ngoặc. Bấm để mở trang dịp. | `/guide/season-detail` | `season-panel.tsx:116-119`; `lib/season/panel.ts:48` |
| colDate | `season.panel.columns.date` | Ngày hoặc khoảng ngày của dịp (tháng viết tiếng Anh). Rê chuột để xem nguồn; nguồn khác lệch ngày thì hiện thêm dòng nhỏ "other source". | — | `season-panel.tsx:120-123`; `lib/season/season-labels.ts:14-20`; `lib/season/holidays.ts:96-101` |
| colLeft | `season.panel.columns.left` | Còn bao lâu tới dịp, bằng tiếng Anh: "tomorrow", "in 14 days", "today", hoặc "in progress (until …)" khi dịp đang diễn ra. | — | `season-panel.tsx:124`; `lib/season/season-labels.ts:22-30`; xem Q4 |
| colCollections | `season.panel.columns.collections` | Số collection phần A, kèm tổng sản phẩm (PDP), số lỗi và phần trăm đã Done khi đã có danh sách sản phẩm. Bấm để mở danh sách từng collection với số sản phẩm, lỗi, Done, hoặc <b>chưa quét</b>. | — | `season-panel.tsx:27-60`; `messages/vi/season.json:41-46` |
| colPartB | `season.panel.columns.notInCollection` | Số sản phẩm phần B của dịp; bấm số để mở trang dịp. | `/guide/season-detail#columns` | `season-panel.tsx:126-131`; `lib/season/seasons.ts:142` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| refreshHolidays | `season.panel.refresh` | Lấy lại ngày các dịp lễ cho năm trước, năm nay và năm sau; nguồn nào lỗi thì giữ ngày đã lấy lần trước của nguồn đó. Khi lịch lễ cũ, nút chuyển vào băng cảnh báo. | — | `season-panel.tsx:78,84,87`; `worker/jobs/holidays.ts:1-2`; `lib/season/holidays.ts:22-23,65` |
| expandCollections | `season.panel.collections {shown: 27}` | Bấm vào ô ở cột Collection theo mùa để mở hoặc gập danh sách; bấm tên collection để mở collection đó. | — | `season-panel.tsx:31-44` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| window | `season.panel.lookahead {shown: 90}` | Dịp hiện trong bảng nếu có ít nhất một ngày nằm trong khoảng hôm nay tới 90 ngày sau; dịp đang diễn ra vẫn hiện, dịp đã qua thì không. | — | `lib/season/holidays.ts:106-114`; `docs/business-rules/SEASONS.md` "Rules" |
| pdp | `season.panel.collectionsChecked {shown: 27, pdps: 1,259, fail: 28, percent: 0}` | PDP là số sản phẩm khác nhau trong mọi collection phần A (một sản phẩm ở hai collection chỉ tính một). "lỗi" đếm sản phẩm chưa Done có dòng Lỗi; phần trăm Done = sản phẩm đã Done chia PDP. | — | `lib/season/seasons.ts:125-140`; `components/features/shared/format.ts:9`; `season-panel.tsx:36` |
| notLoaded | `season.panel.notLoaded {shown: 3}` | Số collection phần A chưa đọc danh sách sản phẩm lần nào. | — | `season-panel.tsx:38`; `lib/season/seasons.ts:129,141` |
| partB | `season.panel.columns.notInCollection` | Đếm sản phẩm Odoo đang bật bán online, có dịp này, có trong lần đọc catalog gần nhất và không nằm trong collection phần A nào. Cấu hình không kiểm tra thì không tính. | — | `lib/season/part-b.ts:25-57` |
| approx | `season.panel.approx` | Hiện khi có collection phần A chưa đọc danh sách hoặc danh sách cũ hơn 24 giờ: số phần B có thể chưa đúng. Mở trang dịp, bấm <b>Làm mới danh sách và check</b>. | `/guide/season-detail#controls` | `season-panel.tsx:131`; `lib/season/seasons.ts:83-88,116,131`; `messages/vi/season.json:37` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stale | `season.panel.staleTitle` | Băng vàng khi lịch lễ đã lấy từ đủ 7 ngày trở lên, thiếu năm cần dùng, hoặc chưa lấy lần nào. Ngày các dịp có thể đã đổi; bấm <b>Làm mới lịch lễ</b> trong băng. | — | `season-panel.tsx:86-90`; `lib/season/holidays.ts:71-76`; `messages/vi/season.json:19-22` |
| sourceErrors | `season.panel.errorsTitle` | Một nguồn lịch không trả lời được (lý do tiếng Anh trong băng). Ngày lần trước của nguồn đó vẫn dùng; thử <b>Làm mới lịch lễ</b> lúc khác. | — | `season-panel.tsx:94-98`; `lib/season/holidays.ts:22-23,35-38` |
| noneInWindow | `season.panel.noneInWindow {shown: 90}` | Không có dịp nào trong khoảng nhìn trước: không có mùa nào cần chuẩn bị. | — | `season-panel.tsx:138-140` |
| undatedAction | `season.panel.undated` | Có dịp chưa có ngày: thử <b>Làm mới lịch lễ</b>; vẫn còn thì báo lập trình viên. | — | `docs/business-rules/SEASONS.md` ("please check"); xem Q3 |
| rulesInvalid | `errors.rules.noticeTitle` | Nút <b>Làm mới lịch lễ</b> bị khoá cho tới khi quy tắc hợp lệ. | `/guide/rules` | `app/(pages)/season/page.tsx:19,26-27`; `components/features/shared/rule-status.tsx:22` |
| loadError | `errors.load.title` | Tải lại trang; vẫn lỗi thì gửi câu lỗi cho lập trình viên. | — | `app/(pages)/season/page.tsx:22`; `messages/vi/guide.json` (`problems.loadProblem`) |

## season-detail — Một dịp (tiêu đề trên màn: "Mùa {title}")

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | — | (h1 "Hướng dẫn: Một dịp"; chưa có khoá tên màn, phase 11 đặt trong `guideScreenSeasonDetail`) | — | `messages/vi/guide.json` (`screens.seasonDetail`); `messages/vi/season.json:7` |
| description | — | Trang một dịp lễ: bảng collection phần A, danh sách sản phẩm phần B và nút làm mới. | — | Theo §9 |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Mở từ Season hoặc khối Ưu tiên mùa sắp tới trên Dashboard. Phần A: mở từng collection để quét như thường; phần B: bấm <b>Làm mới danh sách và check</b>, rồi review và Done ngay trên trang này. | `/guide/season` | `app/(pages)/season/[slug]/page.tsx:55-80`; `messages/vi/guide.json` (`workflow.side.season`, đã duyệt) |
| summary | `season.detail.descriptionChecked` | Dòng dưới tiêu đề: số collection phần A, tổng sản phẩm của chúng (PDP), số sản phẩm phần B và lần check phần B gần nhất. | — | `app/(pages)/season/[slug]/page.tsx:42-49,58`; `lib/views/season-view.ts:17-26`; `messages/vi/season.json:8-9` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| intro | `season.detail.intro` | Đoạn chữ nhỏ dưới tiêu đề tóm tắt nút làm mới; link đầu đoạn quay về danh sách các dịp. | `/season` | `app/(pages)/season/[slug]/page.tsx:67-71`; `messages/vi/season.json:12` |
| partA | `season.partA.title` | Bảng collection theo mùa; dòng chữ nhỏ tiếng Anh dưới tiêu đề là các từ khoá dùng để khớp tên hoặc handle collection. | `#columns` | `components/features/season/season-part-a.tsx:18-26`; `lib/season/seasons.ts:39-46` |
| partB | `season.detail.partBTitle {title: Christmas}` | Danh sách sản phẩm phần B, cùng kiểu bảng với một collection (lọc, review, Done). Chỉ khác ở các điểm ghi trong mục Cột. | `/guide/collection-detail#columns` | `app/(pages)/season/[slug]/page.tsx:73-80`; `components/features/listing/product-listing.tsx:19-22` |
| notOnSite | `season.partB.notOnSite {shown: 1, skus: LP15753}` | Dòng nhỏ trên bảng B: SKU Odoo có dịp này nhưng lần đọc catalog gần nhất không thấy trên site (ngừng bán, hoặc catalog đã cũ). Liệt kê tối đa 15 SKU. | — | `components/features/season/season-part-b-notice.tsx:19-28`; `lib/season/part-b.ts:21-22,53` |

### columns: A. Collection theo mùa
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colCollection | `season.partA.columns.collection` | Tên collection (bấm để mở), dòng dưới là handle. | — | `season-part-a.tsx:47-50` |
| colProducts | `season.partA.columns.products` | Số sản phẩm trong danh sách đã đọc; chưa đọc danh sách thì là con số site công bố. | — | `season-part-a.tsx:51`; `lib/season/seasons.ts:129-132` |
| colFail | `season.partA.columns.fail` | Số sản phẩm chưa Done có dòng Lỗi. Để trống khi collection chưa quét. | — | `season-part-a.tsx:52`; `lib/season/seasons.ts:126,132`; `components/status/count-chip.tsx:20-22` |
| colManual | `season.partA.columns.manual` | Như cột Lỗi, cho dòng Kiểm thủ công. | — | `season-part-a.tsx:53`; `lib/season/seasons.ts:133` |
| colDone | `season.partA.columns.done` | Thanh tiến độ: số sản phẩm đã Done trên tổng sản phẩm. Chỉ hiện khi đã đọc danh sách sản phẩm. | — | `season-part-a.tsx:54`; `lib/season/seasons.ts:133` |
| colLastScan | `season.partA.columns.lastScan` | Lần quét collection gần nhất; hơn 24 giờ thì thêm chữ "cũ", chưa quét thì ghi <b>Chưa quét</b>. | — | `season-part-a.tsx:55`; `components/status/scan-age.tsx:19-37`; `messages/vi/common.json:31-32` |
| colList | `season.partA.columns.list` | Danh sách sản phẩm của collection: <b>Chưa tải</b>, <b>Cũ hơn 24 giờ</b> hoặc <b>Mới</b>. Danh sách cũ hay chưa tải làm phần B có thể thiếu hoặc thừa sản phẩm. | — | `season-part-a.tsx:56`; `lib/season/seasons.ts:83-88,116,131`; `messages/vi/season.json:64-68`; `docs/business-rules/SEASONS.md` ("Part A membership must be current") |

### columns: B. Chưa nằm trong collection (chỉ phần khác một collection)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| sameTable | `listing.label.season {title: Christmas}` | Các cột Check, Trên site, Quy tắc, Kết quả tự động, Review, Ghi chú giống hệt bảng của một collection. | `/guide/collection-detail#columns` | `app/(pages)/season/[slug]/page.tsx:80`; `components/features/listing/product-listing.tsx:19-42` |
| gapRow | — | Mỗi sản phẩm phần B có thêm dòng check "Seasonal collection" ở mức <b>Kiểm thủ công</b>, lý do "Not yet in any … collection": sản phẩm có dịp này trong Odoo nhưng chưa nằm trong collection theo mùa nào. Vì dòng này, mọi sản phẩm phần B đều được tính là có vấn đề. | — | `lib/views/product-view.ts:21-25`; `lib/views/items.ts:12-13`; `docs/business-rules/SEASONS.md` ("extra check row with MANUAL"); dev 02/12 `/season/kwanzaa` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| refresh | `season.detail.refresh` | Đọc lại danh sách sản phẩm của các collection phần A cũ hơn 24 giờ, rồi check mọi sản phẩm phần B bằng dữ liệu catalog. Không quét các collection phần A; sản phẩm đã Done không check lại. | — | `app/(pages)/season/[slug]/page.tsx:61`; `lib/season/refresh-season.ts:1-4,73-91`; `lib/jobs/job-results.ts:45-49` |
| refreshPdp | — | Trang sản phẩm trên lovepop.com chỉ được mở khi chưa rõ nhãn Flash Sale và kết quả giá đang là Lỗi hoặc Kiểm thủ công. lovepop.com chặn giữa chừng thì job dừng, phần đã đọc vẫn được giữ. | — | `lib/season/refresh-season.ts:1-4,92-115` |
| export | `season.detail.export` | Tải Excel danh sách phần B, theo đúng bộ lọc đang chọn. | — | `app/(pages)/season/[slug]/page.tsx:51-52,62`; `app/api/export/route.ts:2,26-31` |
| filters | `listing.filters.area` | Bộ lọc giống một collection; riêng <b>Nhóm check</b> có thêm "Season" và <b>Check</b> có thêm "Seasonal collection". | `/guide/collection-detail#controls` | `components/features/listing/listing-filter-bar.tsx:12-13,24-25`; `lib/domain/check-items.ts:65,74`; `messages/vi/listing.json:17-18` |
| noBulkPass | — | Trang dịp không có nút quét và không có nút Done hàng loạt cho sản phẩm đạt như ở một collection; Done từng sản phẩm hoặc chọn nhiều dòng như thường. | `/guide/collection-detail#controls` | so `app/(pages)/collections/[handle]/page.tsx:42,55` với `app/(pages)/season/[slug]/page.tsx:59-65,80` |
| back | — | Link "‹ Tất cả các dịp" hoặc mục Season trên đường dẫn đầu trang để quay lại. | `/season` | `app/(pages)/season/[slug]/page.tsx:57,69` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| shown | `listing.shownCount {shown: 11, total: 11}` | Số sản phẩm phần B đang hiện theo bộ lọc trên tổng số. | — | `product-listing.tsx:23,33-36`; `messages/vi/listing.json:6-7` |
| lastChecked | `season.detail.descriptionChecked` | "check lần cuối" là lần check mới nhất trong các sản phẩm phần B, không phải lần quét collection phần A. | — | `lib/views/season-view.ts:22-24` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| incomplete | `season.partB.incompleteTitle` | Có collection phần A chưa tải hoặc cũ hơn 24 giờ: phần B có thể thiếu hoặc thừa. Bấm <b>Làm mới danh sách và check</b>. | — | `season-part-b-notice.tsx:10-18`; `messages/vi/season.json:72-74` |
| noPartA | `season.partA.empty` | Không collection nào khớp từ khoá của dịp: mọi sản phẩm Odoo của dịp đều nằm ở phần B. | `/guide/rules` | `season-part-a.tsx:62-64`; `lib/season/part-b.ts:45-55` |
| emptyB | `listing.table.emptyTitle` | Phần B không có sản phẩm nào thì bảng cũng hiện câu này, dù chưa đặt bộ lọc nào. | — | dev 02/12 `/season/hanukkah`; `messages/vi/listing.json:45-46`; xem Q5 |
| rulesInvalid | `errors.rules.noticeTitle` | Nút <b>Làm mới danh sách và check</b> bị khoá cho tới khi quy tắc hợp lệ. | `/guide/rules` | `app/(pages)/season/[slug]/page.tsx:50,61,66` |
| unknownSlug | — | Địa chỉ không phải tên một dịp thì trang báo không tìm thấy; mở dịp từ Season. | `/season` | `components/features/season/load-season.ts:17-22`; dev 02/12 `/season/not-a-season` (404) |
| loadError | `errors.load.title` | Tải lại trang; vẫn lỗi thì gửi câu lỗi cho lập trình viên. | — | `app/(pages)/season/[slug]/page.tsx:35` |

## mismatches — Sản phẩm lệch nguồn

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `mismatches.title` | (h1 "Hướng dẫn: Sản phẩm lệch nguồn") | — | `messages/vi/mismatches.json:2` |
| description | — | Bốn nhóm sản phẩm lệch giữa trang live, Shopify và Odoo: mỗi nhóm nghĩa là gì và đọc bảng thế nào. | — | Theo §9 |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Gom các sản phẩm mà nguồn này có còn nguồn kia không có hoặc không khớp, chia 4 nhóm. Số liệu lấy từ danh sách sản phẩm đã đọc của các collection và kết quả quét gần nhất, nên quét lại collection thì nhóm mới cập nhật. | — | `components/features/mismatches/load-mismatches.ts:6-12`; `lib/views/mismatches.ts:1-2,35-64` |
| notListed | — | SKU chỉ có trong Odoo mà không có trên site không nằm ở đây. | — | `messages/vi/mismatches.json:3`; `load-mismatches.ts:8` |
| next | — | Bấm tên sản phẩm để mở trang sản phẩm, hoặc bấm tên collection để mở collection đó. | — | `components/features/mismatches/mismatch-group-table.tsx:21-25,36-41` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| tabs | `mismatches.groupsNav` | Hàng nút đầu trang: <b>Tất cả</b> và 4 nhóm, trong ngoặc là số sản phẩm của nhóm. | `#controls` | `app/(pages)/mismatches/page.tsx:39-51`; `messages/vi/common.json:51` |
| gridOnly | `mismatches.group.grid_only` | Khách thấy sản phẩm trên trang collection live, nhưng sản phẩm không nằm trong collection đó trên Shopify. | — | `lib/views/items.ts:24-27`; `lib/views/mismatches.ts:35-40`; `docs/spec/01-du-lieu-dau-vao.md:41-44` |
| shopifyOnly | `mismatches.group.shopify_only` | Ngược lại: sản phẩm có trong collection trên Shopify nhưng không hiện trên trang collection live. | — | `lib/views/items.ts:24-27`; `docs/spec/01-du-lieu-dau-vao.md:41-44` |
| notInOdoo | `mismatches.group.not_in_odoo` | Sản phẩm trên site không có SKU, hoặc SKU không có trong file Odoo đang dùng. Các check cần Odoo của sản phẩm này sẽ ra Kiểm thủ công hoặc Bỏ qua. | — | `lib/views/mismatches.ts:42-47`; `docs/spec/01-du-lieu-dau-vao.md:198-204` |
| duplicateTitle | `mismatches.group.duplicate_title` | Sản phẩm có tiêu đề trùng một sản phẩm khác trên site (không phân biệt hoa thường, khoảng trắng, kiểu nháy). Đây chính là các dòng Lỗi của check tên trùng. | — | `lib/views/mismatches.ts:49-54`; `docs/spec/03-kiem-tra-ten.md:351-366` |
| groupPanel | `mismatches.productCount {shown: 204}` | Mỗi nhóm một khung: tên nhóm, số sản phẩm, một dòng mô tả tiếng Anh, rồi bảng. | — | `app/(pages)/mismatches/page.tsx:52-57` |

### columns: bảng của mỗi nhóm
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colProduct | `mismatches.columns.product` | Tên sản phẩm trên site; bấm để mở trang sản phẩm trong app. | — | `mismatch-group-table.tsx:17-26` |
| colSku | `mismatches.columns.sku` | SKU trên site; "–" khi sản phẩm không có SKU. | — | `mismatch-group-table.tsx:27` |
| colHandle | `mismatches.columns.handle` | Phần cuối địa chỉ trang sản phẩm trên lovepop.com. | — | `mismatch-group-table.tsx:28` |
| colCollection | `mismatches.columns.collection` | Mọi collection có sản phẩm này trong danh sách đã đọc, bấm để mở. Chỗ lệch có thể chỉ ở một trong số đó. | — | `mismatch-group-table.tsx:29-45`; `lib/views/mismatches.ts:15-31`; xem Q6 |
| colDetail | `mismatches.columns.detail` | Lý do cụ thể, tiếng Anh: lệch giữa trang live và Shopify, SKU không có trong Odoo, hoặc sản phẩm nào trùng tên. | — | `mismatch-group-table.tsx:46`; `lib/views/items.ts:24-27`; `lib/views/mismatches.ts:46,53` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| tabAll | `common.filter.all` | Hiện cả 4 nhóm, nhóm này nối nhóm kia. | `/mismatches` | `app/(pages)/mismatches/page.tsx:35,40-42` |
| tabGroup | — | Bấm một nhóm để chỉ xem nhóm đó. Nhóm đang chọn nằm trong địa chỉ trang, nên chép link gửi người khác là mở đúng nhóm. | — | `app/(pages)/mismatches/page.tsx:43-50`; `load-mismatches.ts:17-21` |
| sort | — | Bấm tiêu đề cột <b>Sản phẩm</b>, <b>SKU</b> hoặc <b>Handle</b> để xếp tăng hay giảm. Cách xếp mất khi tải lại trang. | — | `components/data-table/data-table.tsx:47,106-107,141`; `mismatch-group-table.tsx:32,46` (hai cột còn lại không xếp được); `messages/vi/mismatches.json:13-15` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| counts | `mismatches.productCount {shown: 26}` | Mỗi sản phẩm chỉ tính một lần trong một nhóm, dù lệch ở nhiều collection. Một sản phẩm có thể nằm ở nhiều nhóm cùng lúc. | — | `lib/views/mismatches.ts:28-33,57-64` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| emptyGroup | `mismatches.emptyGroup` | Nhóm không có ai lệch; số trên nút nhóm là (0). | — | `mismatch-group-table.tsx:82`; `lib/views/mismatches.ts:56` |
| neverScanned | — | Các nhóm chỉ có dữ liệu sau khi app đã đọc danh sách sản phẩm của collection (quét collection, hoặc làm mới danh sách ở trang một dịp). Mới dùng app thì quét collection trước rồi quay lại. | `/guide/collection-detail` | `lib/views/mismatches.ts:35-54` (mọi nhóm đọc từ danh sách sản phẩm của collection hoặc kết quả quét) |
| loadError | `errors.load.title` | Tải lại trang; vẫn lỗi thì gửi câu lỗi cho lập trình viên. | — | `app/(pages)/mismatches/page.tsx:33` |

## Câu hỏi cho người duyệt
- **Q1 · Ghi chú Sức khoẻ catalog nói khác code.** Trên màn: <b>Số liệu tính trên các sản phẩm đã quét và chưa Done.</b> (`dashboard.health.note`). Code: tổng gồm cả sản phẩm đã Done, và Done được tính vào **Không cần xử lý** (`lib/views/dashboard-health.ts:2-5,19`). Nháp viết theo code (`numbers.buckets`, `numbers.audited`). Giữ vậy và nhờ phiên UI sửa câu ghi chú trên màn, hay bạn muốn code đổi theo ghi chú? → Đáp (02/12): hướng dẫn theo code: tổng gồm cả sản phẩm đã Done, Done tính vào Không cần xử lý.
- **Q2 · Bảng Thiếu giá tham chiếu: nên làm gì?** Nháp chỉ nói "gom để gửi bổ sung một lần" (theo chú thích code, `missing-references-panel.tsx:15`) và trỏ sang mục Thiếu tham chiếu đã duyệt (nạp file Odoo mới; vẫn thiếu thì báo lập trình viên). Có cần ghi rõ gửi cho ai không? → Đáp (02/12): giữ "báo lập trình viên" như mục Thiếu tham chiếu đã duyệt, không ghi thêm.
- **Q3 · Dịp chưa có ngày** (`states.undatedAction`): "thử Làm mới lịch lễ; vẫn còn thì báo lập trình viên" là lời khuyên, code chỉ liệt kê dịp và không đoán ngày (`docs/business-rules/SEASONS.md`). Đồng ý? → Đáp (02/12): giữ lời khuyên.
- **Q4 · Cột Còn và Ngày bằng tiếng Anh** ("in 3 days", "in progress (until 28 Feb)", "Fri 25 Dec 2026"). Nháp mô tả đúng như trên màn. Có muốn ghi thêm câu "tiếng Anh vì app giữ định dạng cũ" không, hay đây là việc nên dịch trên màn (xem Gợi ý S3)? → Đáp (02/12): mô tả đúng như trên màn, không thêm câu giải thích vì sao là tiếng Anh.
- **Q5 · Phần B rỗng hiện "Không có sản phẩm nào khớp bộ lọc"** dù chưa lọc (`/season/hanukkah`). Nháp viết thẳng như vậy (`states.emptyB`). Nếu phiên UI sửa câu rỗng riêng cho phần B thì dòng này đổi theo. → Đáp (02/12): viết đúng như màn đang hiện.
- **Q6 · Cột Collection ở Sản phẩm lệch nguồn** liệt kê mọi collection chứa sản phẩm, không chỉ collection bị lệch (`lib/views/mismatches.ts:15-31`). Nháp nói rõ "chỗ lệch có thể chỉ ở một trong số đó". Đủ chưa, hay muốn đề nghị code chỉ hiện collection lệch? → Đáp (02/12): giữ như nháp.
- **Q7 · Nhóm lệch: nên làm gì?** Code và spec chỉ mô tả, không có lời khuyên xử lý cho 3 nhóm đầu (lệch trang live/Shopify, không có trong Odoo). Nháp không viết "nên làm gì" cho các nhóm này. Bạn muốn thêm lời khuyên (vd "báo người quản lý Shopify", "nạp file Odoo mới rồi quét lại") không? → Đáp (02/12): chỉ mô tả, không thêm lời khuyên "nên làm gì" cho các nhóm lệch.

## Cố ý bỏ
- `dashboard.statsRegion`, `dashboard.missingRefs.tableRegion`, `caption`, `season.panel.tableRegion`, `caption`, `season.partA.tableRegion`, `caption`, `doneProgress`, `failChip`, `manualChip`, `season.panel.dateSource(s)`, `approxTitle`: nhãn cho trình đọc màn hình hoặc chữ hiện khi rê chuột, không phải khối riêng; ý nghĩa đã nằm trong dòng cột tương ứng.
- `dashboard.health.ringLabel`, `dashboard.health.note`: ring đã giải thích ở `numbers.ring`; ghi chú xem Q1.
- Hiệu ứng số chạy lên và thanh màu động trên Dashboard: chỉ là chuyển động, số cuối cùng là số thật (`count-up-number.tsx:21-26`).
- `season.detail.title`/`description`: tiêu đề và dòng tóm tắt theo từng dịp, đã giải thích ở `purpose.summary`.
- Bảng sản phẩm phần B (cột, lọc, gom dòng, phân trang, chọn nhiều, review, Done): theo phase 06 chỉ link `/guide/collection-detail#columns` và `#controls`.
- Toast khi bấm nút job (`common.job.queued`) và khung kết quả job dưới nút: chung cho mọi nút job, giải thích ở trang con Nguồn dữ liệu · Jobs (nhóm C).

## Gợi ý về giao diện (không sửa, chỉ ghi lại cho phiên UI)
- **S1** Ghi chú `dashboard.health.note` sai phạm vi (Q1).
- **S2** Cột "Đang thiếu" lặp chữ: "Assorted Pack · Assorted Pack · 15-pack · non-license · non-license" (dev 02/12). Có thể dữ liệu "missing" có cấu hình = kiểu và license lặp; đọc rất rối.
- **S3** Cột Còn/Ngày của bảng mùa và "title or handle matches: …" ở phần A là tiếng Anh trên màn tiếng Việt (`season-labels.ts`, `season-part-a.tsx:26`).
- **S4** Câu cảnh báo phần B khi không có danh sách chưa tải: "0 danh sách collection theo mùa chưa tải và 1 danh sách cũ hơn 24 giờ" (dev `/season/hanukkah`): nên bỏ vế "0 … chưa tải".
- **S5** Phần B rỗng hiện câu "khớp bộ lọc / bấm Xóa bộ lọc" dù không lọc (Q5).
- **S6** Đoạn `season.detail.intro` dùng nhiều từ kỹ thuật ("lưới sản phẩm live", "catalog index", "PDP", "nhãn Flash Sale"); dòng "Seasonal collection" phần B hiện cả "(docs/SEASONS.md)" trong cột Quy tắc — tên file lọt ra màn.
- **S7** Tiêu đề khối Done bị mở lại ghi "vì site đổi", nhưng code mở lại cả khi Odoo đổi (`lib/signoff/reopen.ts` so cả dữ liệu Odoo; hướng dẫn đã duyệt bước 4b ghi "Site hoặc Odoo").
- **S8** Địa chỉ dịp không tồn tại ra trang 404 tiếng Anh mặc định ("This page could not be found.").
- **S9** Cột Collection ở Sản phẩm lệch nguồn liệt kê cả collection không lệch (Q6).
- **S10** Hint `dashboard.todo.noReferenceHint` "Nạp lại file Odoo ở Nguồn dữ liệu" có thể khiến Vi nghĩ nạp lại là đủ, trong khi phần lớn trường hợp là thiếu giá chuẩn trong quy tắc (cột Đang thiếu toàn cấu hình · gói · license).
