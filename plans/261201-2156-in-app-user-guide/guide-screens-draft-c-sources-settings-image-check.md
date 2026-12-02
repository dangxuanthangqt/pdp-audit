# Nháp trang con hướng dẫn — nhóm C (vi)
- **Trạng thái:** Duyệt 02/12 (người dùng duyệt cả 4 nhóm; câu trả lời ghi ở cuối từng câu hỏi)
- **Nguồn:** commit `4d26522` của pdp-audit-web (nhánh `main`). Cây làm việc chỉ có file chưa theo dõi (`docs/pdp-check-mechanism.html`, `plans/`, `tests/unit/rules-edit/`), không file nào được dẫn ở đây đang sửa dở. Đã mở 3 màn trên dev server (dữ liệu dev, chỉ GET, không bấm nút ghi) ngày 02/12.
- **Độ dài** (đếm tiếng trong cột "Chữ người đọc thấy", chưa tính tên hiện bằng khoá): sources: ~1.440 âm tiết (≈ 5 phút) · settings: ~560 âm tiết (≈ 2 phút) · image-check: ~1.320 âm tiết (≈ 4–5 phút). Cả ba dưới 1.500.
- **Khi nạp vào code (02/12):** dòng có nhiều khoá dùng khoá đầu làm nhãn (tên còn lại đã nằm trong chữ); bỏ dấu `**` (chỉ `<b>` tên UI); mẫu số theo cách app hiện (19,000).
- **Cách đọc:** như mẫu phase 06. Cột "Nhãn UI (khoá)" là khoá phase 11 dùng để hiện tên; cột "Chữ người đọc thấy" chỉ là phần giải thích đứng sau tên. Đường dẫn ở cột "Đối chiếu" tính từ `pdp-audit-web/`.

## sources — Nguồn dữ liệu · Jobs

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `sources.title` | (h1 "Hướng dẫn: " + tên màn) | — | `messages/vi/sources.json:2` |
| description | — | Đưa dữ liệu vào app, chạy job lấy dữ liệu và xem job nào xong, job nào lỗi. | — | `messages/vi/sources.json:3`; `app/(pages)/sources/page.tsx:47-63` |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Đây là cửa đưa dữ liệu vào app: file Odoo, danh sách sản phẩm trên lovepop.com (catalog), lịch lễ và kết quả quét từng collection. Mọi job, bấm ở trang nào, cũng được ghi lại ở đây. | — | `app/(pages)/sources/page.tsx:48-62`; `worker/jobs/catalog.ts:1-3`; `worker/jobs/holidays.ts:1-2`; `components/features/sources/load-sources.ts:95` |
| when | — | Vào đầu ngày để nạp file Odoo mới, khi Dashboard báo dữ liệu cũ, và khi một job báo lỗi. Nạp xong thì sang <b>Collections</b> để quét và review. | `/collections` | `guide-content-draft-vi.md` step1, step1b (đã duyệt); `messages/vi/shell.json:13` (`shell.sections.collections`) |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| blockedBanner | `sources.blocked.title {n: 3, shown: 3}` | Băng vàng ở đầu trang: tổng số lần lovepop.com từ chối công cụ và lúc bị chặn gần nhất. Băng còn hiện chừng nào nhật ký còn ghi một lần chặn, kể cả lần đã lâu. | `/sources#rate-limits` | `app/(pages)/sources/page.tsx:39-46`; `messages/vi/sources.json:4-7`; `components/features/sources/load-sources.ts:97,108` (tổng của cả nhật ký, không lọc theo giờ) |
| hourBanner | `sources.rateLimitBanner.title` | Băng này khác: hiện ở đầu mọi trang, chỉ khi lần chặn gần nhất chưa quá 1 giờ. Lúc đó quét online sẽ thất bại. | `/sources#rate-limits` | `components/features/sources/rate-limit-banner.tsx:9,22-43`; `app/layout.tsx:28`; `messages/vi/sources.json:112-116`; test `tests/unit/pages/rate-limit-banner-and-backup.test.ts` "warns, with a link to the log, when the last 429 is less than an hour old", "stays quiet for an old 429" |
| rulesBanner | `errors.rules.noticeTitle` | Băng đỏ khi quy tắc đang lỗi, kèm khung chi tiết bằng tiếng Anh. Cách xử lý ở mục tình huống bên dưới. | `#states` | `app/(pages)/sources/page.tsx:38`; `components/features/shared/rule-status.tsx:25-33`; `messages/vi/errors.json:19-20` |
| activeJobs | `sources.activeJobs.title` | Chỉ hiện khi lúc mở trang đang có job chờ hoặc chạy, kể cả job bấm ở trang khác. Mỗi job một thanh tiến độ tự cập nhật; xong rồi vẫn nằm đây kèm kết quả cho tới khi bấm <b>Đóng</b>. | — | `app/(pages)/sources/page.tsx:34,47`; `components/features/sources/active-jobs.tsx:8-35`; `components/jobs/job-progress.tsx:131-136` (`common.actions.close`, `messages/vi/common.json:35`) |
| odooPanel | `sources.odoo.title` | Khung nhận file Odoo (bản xuất danh sách sản phẩm từ Odoo, dạng Excel) và lịch sử các lần tải lên. | `/sources#odoo-upload` | `app/(pages)/sources/page.tsx:48-52`; `messages/vi/sources.json:8-10,32` |
| importHistory | `sources.odoo.historyTitle` | Mỗi lần tải một dòng, mới nhất trên cùng, tối đa 10 lần: <b>Hợp lệ</b> hay <b>Bị từ chối</b>, tên file, lúc tải và các con số (xem mục con số). Cảnh báo tiếng Anh màu cam nằm ngay dưới dòng đó. | — | `components/features/sources/import-history.tsx:13-49`; `components/features/sources/load-sources.ts:45,96`; `messages/vi/sources.json:48-49` |
| jobsPanel | `sources.jobs.title` | Ba nút job lấy dữ liệu và ô quét một collection. Tiến độ rồi kết quả của job hiện ngay dưới nút vừa bấm. | `/sources#job-actions` | `app/(pages)/sources/page.tsx:53-61`; `components/features/shared/job-launcher.tsx:31-36,71` |
| jobHistory | `sources.history.title` | Bảng 50 job gần nhất, mới nhất trên cùng, gồm cả job bấm ở Dashboard, Season, trong một collection hay ở Kiểm tra ảnh. | `/sources#job-history` | `components/features/sources/job-history.tsx:39-87`; `components/features/sources/load-sources.ts:44,95`; `components/features/dashboard/data-age-bar.tsx:32`; `components/features/season/season-panel.tsx:78`; `components/features/collection-detail/collection-actions.tsx:30-31` |
| rateLimitLog | `sources.rateLimits.title` | Bằng chứng từng lần lovepop.com chặn công cụ: lúc nào, trang nào, máy chủ trả gì. IT cần bảng này để tìm nguyên nhân. | `/sources#rate-limits` | `components/features/sources/rate-limit-panel.tsx:17-65`; `messages/vi/sources.json:98-111` |

### columns: Lịch sử job (`sources.history.title`)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colJobNumber | — (cột "#") | Số của job, tăng dần theo lúc tạo. Cột này đứng yên khi cuộn bảng sang ngang. | — | `components/features/sources/job-history.tsx:26-28,57,66` |
| colType | `sources.history.columns.type` | Job làm gì, ví dụ <b>Làm mới catalog</b>, <b>Quét collection</b>, <b>Làm mới lịch lễ</b>, <b>Kiểm tra truy cập</b>, <b>Nạp file Odoo</b>, <b>Chuẩn bị kiểm tra ảnh</b>, <b>Nhập kết quả kiểm tra ảnh</b>. | — | `messages/vi/sources.json:73-84` (`sources.jobTypes.*`); `components/features/sources/job-history.tsx:12-24,67` |
| colStatus | `sources.history.columns.status` | <b>Đang chờ</b> (chưa có ai nhận làm), <b>Đang chạy</b>, <b>Hoàn tất</b> (xanh) hoặc <b>Thất bại</b> (đỏ). | — | `messages/vi/sources.json:85-90`; `components/features/sources/job-status-badge.tsx:8-13` |
| colProgress | `sources.history.columns.progress` | Đã làm bao nhiêu trên tổng (vd 12/40), kèm dòng việc đang làm bằng tiếng Anh. | — | `components/features/sources/job-history.tsx:69-72` |
| colCreatedAt | `sources.history.columns.createdAt` | Ngày giờ bấm nút tạo job. | — | `components/features/sources/job-history.tsx:73`; `components/features/shared/format.ts:3-4` |
| colDuration | `sources.history.columns.duration` | Tính từ lúc job bắt đầu chạy tới lúc xong, không tính lúc nằm chờ. Job chưa xong ghi "–". | — | `components/features/sources/job-history.tsx:32-37,74`; `messages/vi/sources.json:91-97` |
| colResult | `sources.history.columns.result` | Câu tóm tắt tiếng Anh của job đã xong. Có báo cáo dài thì bấm dòng "Chi tiết" để mở; nạp Odoo còn liệt kê giá trị Odoo mới chưa có trong quy tắc. | — | `components/features/sources/job-history.tsx:75`; `components/jobs/job-result-block.tsx:13-45`; `messages/vi/common.json:82-88` (`common.jobResult.details`, `common.jobResult.odooValues.*`) |
| colError | `sources.history.columns.error` | Dòng lỗi tiếng Anh, chữ đỏ, khi job thất bại. Chạy lại vẫn lỗi thì gửi nguyên dòng này cho lập trình viên. | — | `components/features/sources/job-history.tsx:76`; `guide-content-draft-vi.md` problem.jobFailed (đã duyệt) |

### columns: Log chặn 429 (`sources.rateLimits.title`)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colTime | `sources.rateLimits.columns.time` | Lúc bị chặn. | — | `components/features/sources/rate-limit-panel.tsx:48`; `messages/vi/sources.json:105` |
| colCode | `sources.rateLimits.columns.status` | Mã lovepop.com trả về, thường là 429: gọi quá nhiều nên bị chặn. | — | `components/features/sources/rate-limit-panel.tsx:49`; `components/features/sources/rate-limit-log.ts:24-27` |
| colUrl | `sources.rateLimits.columns.url` | Trang trên lovepop.com mà công cụ đang mở lúc bị chặn. | — | `components/features/sources/rate-limit-panel.tsx:50` |
| colTechHeaders | — (cột server, cf-ray, retry-after) | Ba cột giữ tên tiếng Anh: máy chủ trả lời, mã tra cứu của Cloudflare và thời gian lovepop.com bảo nên chờ. Chỉ IT cần đọc. | — | `components/features/sources/rate-limit-panel.tsx:13-14,51-53`; `lib/fetch/rate-limit-log.ts:18-25` |
| colBody | `sources.rateLimits.columns.body` | Khoảng 80 ký tự đầu của trang lovepop.com trả về khi chặn. | — | `components/features/sources/rate-limit-panel.tsx:54`; `lib/fetch/rate-limit-log.ts:21` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| chooseFile | `sources.upload.choose` | Mở hộp chọn file, hoặc kéo file thả vào khung nét đứt. Chọn xong thì tên và dung lượng file hiện bên dưới. | — | `components/features/sources/odoo-upload-form.tsx:80-107`; `messages/vi/sources.json:32-35` |
| uploadButton | `sources.upload.submit` | Gửi file lên; app kiểm tra cả file rồi mới nạp, tiến độ hiện ngay dưới nút. Nút mờ khi chưa chọn file, file không hợp lệ, hoặc lần tải trước chưa xong. | — | `components/features/sources/odoo-upload-form.tsx:57-76,115-121`; `lib/scan/odoo-imports.ts:51-79`; E2E `odoo-upload.spec.ts` "Odoo upload: a non-xlsx file and an export missing a column are refused, a valid export is loaded" |
| replaceAll | — | Một file hợp lệ thay toàn bộ dữ liệu Odoo cũ, nên luôn tải bản xuất đầy đủ. Dữ liệu cũ chỉ bị thay khi file mới đã đọc xong. | — | `lib/scan/odoo-load.ts:103-110`; `docs/spec/01-du-lieu-dau-vao.md:116-117`; `guide-content-draft-vi.md` step1 (đã duyệt) |
| refreshCatalog | `sources.jobs.refreshCatalog` | Đọc lại danh sách collection và mọi sản phẩm đang có trên lovepop.com; có file Odoo mới hơn thì nạp luôn. Bấm khi Dashboard báo catalog cũ hoặc chưa có. | — | `worker/jobs/catalog.ts:1-3,15-28`; `messages/vi/common.json:25-28` (`common.freshness.*`) |
| refreshHolidays | `sources.jobs.refreshHolidays` | Lấy ngày lễ năm trước, năm nay và năm sau cho màn Season. Nguồn nào lỗi thì giữ ngày cũ của nguồn đó. | `/guide/season` | `worker/jobs/holidays.ts:1-2,14-17` |
| checkAccess | `sources.jobs.checkAccess` | Gửi hai yêu cầu tới lovepop.com, một từ công cụ và một theo cách gọi thông thường, kèm tuổi dữ liệu sản phẩm và file Odoo. Bấm khi nghi bị chặn rồi gửi báo cáo (tiếng Anh) cho IT. | — | `lib/jobs/check-access.ts:1-4`; `worker/jobs/check-access.ts:1-2,10-15`; Q5 |
| scanInput | `sources.scan.label` | Gõ handle của collection (như chữ mờ mẫu trong ô) hoặc dán link collection trên lovepop.com. | — | `components/features/sources/scan-job-form.tsx:57-63,82-88`; `messages/vi/sources.json:24,27` |
| offlineBox | `sources.scan.offline` | Tích ô này thì lần quét không gửi yêu cầu nào tới lovepop.com: danh sách sản phẩm lấy từ dịch vụ tìm kiếm của site, nội dung lấy từ catalog đã tải lần trước. Dùng khi đang bị chặn. | — | `worker/jobs/scan.ts:1-3`; `lib/jobs/job-types.ts:19-20`; E2E `jobs-offline-429.spec.ts` "an offline rescan reaches done using only the Constructor grid" (`storefront_requests: 0`) |
| scanButton | `sources.scan.submit` | Xếp job quét collection: đọc danh sách sản phẩm, mở từng trang sản phẩm rồi chấm theo quy tắc, giống nút <b>Quét collection</b> trong một collection. Nút khoá khi quy tắc đang lỗi hoặc job quét vừa bấm chưa xong. | `/guide/collection-detail#controls` | `components/features/sources/scan-job-form.tsx:34-53,70`; `worker/jobs/scan.ts:1-3`; `messages/vi/collection-detail.json:9` (`collectionDetail.actions.scan`) |
| sameJob | `common.job.attached {id: 12}` | Bấm một job khi job y hệt đang chờ hoặc đang chạy thì app không tạo job mới mà theo dõi luôn job đó. | — | `lib/jobs/enqueue.ts:1-3,48-51`; `components/features/shared/job-launcher.tsx:33-35,53-55`; `messages/vi/common.json:79` |
| closeJob | `common.actions.close` | Ẩn khung kết quả của job đã xong; job vẫn nằm trong <b>Lịch sử job</b>. | — | `components/jobs/job-progress.tsx:131-136`; `components/jobs/use-followed-job.tsx:24` |
| viewLog | `sources.rateLimitBanner.viewLog` | Nút trên băng 1 giờ: nhảy tới bảng <b>Log chặn 429</b>. | `/sources#rate-limits` | `components/features/sources/rate-limit-banner.tsx:35-39` |
| downloadLog | `sources.rateLimits.download` | Tải về toàn bộ nhật ký chặn để gửi IT. Chỉ hiện khi đã có ít nhất một lần chặn. | — | `components/features/sources/rate-limit-panel.tsx:25-31`; `app/api/sources/rate-limit-log/route.ts` (trả cả file) |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| nBlockedTotal | `sources.blocked.title {n: 3, shown: 3}` | Đếm mọi lần chặn có trong nhật ký từ trước tới nay, không chỉ hôm nay. | — | `components/features/sources/rate-limit-log.ts:20-35`; `components/features/sources/load-sources.ts:97,108` |
| nHour | `sources.rateLimitBanner.title` | Băng đầu trang tự tắt khi lần chặn mới nhất đã quá 1 giờ. | — | `components/features/sources/rate-limit-banner.tsx:8-9,12-17` |
| nLogHint | `sources.rateLimits.hint {n: 120, shown: 120, entries: 50}` | Tổng số lần chặn; bảng chỉ hiện 50 lần gần nhất, file tải về thì đủ. | — | `components/features/sources/rate-limit-log.ts:20,35`; `components/features/sources/load-sources.ts:48-49,97` |
| nHistoryCount | `sources.history.count {n: 50, shown: 50}` | Số job đang hiện trong bảng, tối đa 50. | — | `components/features/sources/load-sources.ts:44,95`; `components/features/sources/job-history.tsx:50` |
| nRows | `sources.imports.rows {n: 19000, shown: 19,000}` | Số sản phẩm có SKU trong file, mỗi SKU đếm một lần. | — | `lib/sources/odoo-validate.ts:61`; `components/features/sources/import-history.tsx:32` |
| nActiveOnline | `sources.imports.activeOnline {n: 6000, shown: 6,000}` | Số sản phẩm Odoo ghi là Active trên Shopify và có bán ở kênh Online Store. | — | `lib/sources/odoo-fields.ts:23-26`; `lib/sources/odoo-validate.ts:62` |
| nExportedOn | `sources.imports.exportedOn {day: 2026-12-01}` | Ngày ghi trong tên file (dạng năm-tháng-ngày); tên không có ngày thì lấy ngày lưu của file. | — | `lib/sources/odoo-validate.ts:39-49` |
| nLoaded | `sources.imports.loadedAt` · `sources.imports.notLoaded` | Lúc dữ liệu trong file vào app. <b>chưa nạp</b>: file hợp lệ nhưng đang nạp hoặc nạp bị dừng giữa chừng; đứng mãi như vậy thì tải file lên lại. | — | `components/features/sources/import-history.tsx:35`; `lib/scan/odoo-imports.ts:67-77` (dòng hợp lệ ghi trước khi nạp, giờ nạp ghi sau) |
| nProgress | — (khoá `common.job.progressText` có trạng thái tiếng Việt, không dùng làm mẫu chung vi/en) | Thanh tiến độ: số việc đã xong trên tổng; job chưa biết tổng thì thanh chạy qua lại. Trang tự đọc lại tiến độ mỗi 2 giây, không cần tải lại. | — | `components/jobs/job-progress.tsx:34-38,96-126` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stNoUpload | `sources.imports.empty` | Chưa tải file Odoo nào ở đây: tải bản xuất đầy đủ mới nhất lên. Nếu app chưa từng có dữ liệu Odoo, job quét sẽ thất bại với dòng lỗi báo thiếu file Odoo. | `/sources#odoo-upload` | `messages/vi/sources.json:47`; `lib/scan/odoo-sources.ts:107`; `worker/jobs/scan.ts:20-28` |
| stFileWrongHere | `sources.upload.problem.notXlsx` · `sources.upload.problem.empty` · `sources.upload.problem.tooLarge {mb: 50}` | Chữ đỏ dưới khung và nút tải lên bị mờ: chọn lại đúng bản xuất Excel từ Odoo, nhỏ hơn 50 MB. | — | `components/features/sources/odoo-upload-form.tsx:14,22-28,109-113`; `messages/vi/sources.json:40-44`; E2E `odoo-upload.spec.ts:29-31` |
| stFileRefused | `sources.imports.rejected` | Job <b>Thất bại</b> và dòng lịch sử ghi <b>Bị từ chối</b> kèm lý do tiếng Anh: file hỏng hay không phải Excel thật, thiếu cột cần dùng, không có sản phẩm nào có SKU, hoặc không sản phẩm nào đang bán online. Xuất lại bản đầy đủ từ Odoo rồi tải lên lại; trong lúc đó app vẫn dùng dữ liệu Odoo cũ. | `/settings#settings-odoo-columns` | `lib/scan/odoo-imports.ts:55-75`; `lib/sources/odoo-validate.ts:63-69`; `lib/sources/xlsx-archive-guard.ts:85-139`; E2E `odoo-upload.spec.ts:33-40`; `guide-content-draft-vi.md` problem.odooRefused (đã duyệt) |
| stUploadFailed | `sources.upload.failed` | Không gửi được file: file vẫn đang được chọn, đọc lý do trong thông báo rồi bấm tải lên lại. | — | `components/features/sources/odoo-upload-form.tsx:30-34,71-73`; `messages/vi/sources.json:38` |
| stQueued | `common.job.status.queued` | Job đứng mãi ở trạng thái này: phần chạy job nền đang tắt. Báo người phụ trách bật lại app; job đã xếp sẽ chạy khi app bật lại. | — | `messages/vi/common.json:64`; `guide-content-draft-vi.md` problem.jobQueued (đã duyệt, bỏ nhắc cách bật); dev server 02/12: job #1 đứng ở trạng thái này khi phần chạy job tắt |
| stFailed | `sources.jobStatus.failed` | Đọc dòng lỗi dưới nút hoặc ở cột <b>Lỗi</b>. Bị chặn 429 thì làm như dòng dưới; lỗi khác thì chạy lại một lần, vẫn lỗi thì gửi dòng lỗi cho lập trình viên. | — | `components/jobs/job-progress.tsx:129`; `components/features/sources/job-history.tsx:76`; `messages/vi/sources.json:69`; E2E `jobs-offline-429.spec.ts` "a storefront answering 429 fails the online rescan…"; `guide-content-draft-vi.md` problem.jobFailed |
| stBlocked | `sources.rateLimitBanner.title` | Quét online lúc này sẽ thất bại, phần đã đọc trước lúc bị chặn vẫn được giữ. Quét bằng ô <b>Offline (dùng cache)</b> hoặc đợi rồi thử lại; chặn kéo dài thì bấm <b>Kiểm tra truy cập lovepop.com</b> và <b>Tải log để gửi IT</b>. | `/sources#rate-limits` | `worker/jobs/scan.ts:3-4`; `messages/vi/sources.json:16,25,101,115`; `guide-content-draft-vi.md` problem.blocked (đã duyệt) |
| stRulesInvalid | `errors.rules.invalidReason` | Khi quy tắc lỗi, nút <b>Quét</b>, <b>Làm mới catalog</b> và <b>Làm mới lịch lễ</b> bị khoá, dòng chữ xám dưới nút nói lý do. Tải file Odoo và kiểm tra truy cập vẫn dùng được; báo lập trình viên và quét lại khi quy tắc đã sửa. | `/rules` | `app/(pages)/sources/page.tsx:33,49,56-60`; `components/features/shared/job-launcher.tsx:44,66,70`; `components/features/sources/scan-job-form.tsx:27,70,76`; `messages/vi/errors.json:21` |
| stBadHandle | `sources.scan.invalidHandle` | Ô quét không nhận ra collection: gõ đúng handle hoặc dán đúng link collection. Chữ đã gõ vẫn giữ trong ô để sửa. | — | `components/features/sources/scan-job-form.tsx:36-40,62,82-88` |
| stPollLost | `common.job.retrying` | Trang tạm mất kết nối khi đọc tiến độ và đang tự thử lại; job vẫn chạy bình thường. | — | `components/jobs/job-progress.tsx:34-36,71-75,137-142`; `messages/vi/common.json:77` |
| stLoadError | `errors.load.title` | Trang không đọc được dữ liệu, lý do hiện ngay dưới. Tải lại trang; vẫn lỗi thì gửi lý do cho lập trình viên. | — | `app/(pages)/sources/page.tsx:30`; `components/features/shared/load-problem.tsx:11-21`; `messages/vi/errors.json:16` |

## settings — Cài đặt

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `settings.title` | (h1 "Hướng dẫn: " + tên màn) | — | `messages/vi/settings.json:2` |
| description | — | Xem cấu hình app đang dùng và sao lưu dữ liệu. | — | `messages/vi/settings.json:3,26-29` |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Màn này cho biết app quét trang nào, gọi nhanh tới đâu, đọc file Odoo theo cột nào và dùng ngưỡng nào. Mọi giá trị chỉ để xem; việc duy nhất làm được là sao lưu. | — | `components/features/settings/load-settings.ts:32-49`; `components/features/settings/settings-view.tsx:37-90`; `messages/vi/settings.json:3` |
| when | — | Vào để sao lưu, hoặc khi lập trình viên hỏi cấu hình. Muốn đổi giá trị thì báo lập trình viên; cột Odoo và ngưỡng thì xem ở <b>Quy tắc</b>. | `/guide/rules#shared` | `messages/vi/settings.json:3,37,42`; `messages/vi/rules.json:7,204,209` (`rules.tabs.shared`, đơn vị `thresholds`, `odoo-columns`); `messages/vi/shell.json:18` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| connection | `settings.connection.title` | Địa chỉ cửa hàng, tốc độ gọi, thời gian giữ trang sản phẩm đã tải, và khoá riêng để qua Cloudflare. | — | `components/features/settings/settings-view.tsx:44-57` |
| machine | `settings.machine.title` | Múi giờ, nơi app cất dữ liệu và file database. Hai dòng đường dẫn chỉ để lập trình viên tra khi hỗ trợ. | — | `components/features/settings/settings-view.tsx:58-64`; `messages/vi/settings.json:19-25`; Q6 |
| backup | `settings.backup.title` | Nút sao lưu. Chữ nhỏ cạnh tên khối cho biết bản sao nằm ở đâu và app chỉ giữ các bản mới nhất. | `/settings#settings-backup` | `components/features/settings/settings-view.tsx:65-67`; `messages/vi/settings.json:27-28` (không chép lại đường dẫn trên màn) |
| odooColumns | `settings.odooColumns.title` | Mỗi dòng một cặp: tên trường app dùng (trái) và tên cột trong file Odoo (phải). App đọc file Odoo theo bảng này, thiếu cột thì file bị từ chối. | `/guide/rules#shared` | `components/features/settings/settings-view.tsx:68-78`; `components/features/settings/load-settings.ts:17-18,36,45`; `lib/sources/odoo-validate.ts:57-69` |
| thresholds | `settings.thresholds.title` | Hai mốc dùng khi chấm giá và mô tả (xem mục con số). Khối này ẩn khi quy tắc đang lỗi. | — | `components/features/settings/settings-view.tsx:79-86`; `components/features/settings/load-settings.ts:19-20,46` |
| ruleErrors | — | Khi quy tắc lỗi, cuối trang có khung chữ tiếng Anh liệt kê từng lỗi; gửi khung này cho lập trình viên. | `/rules` | `components/features/settings/settings-view.tsx:87`; `components/shell/rule-errors-panel.tsx:10-23` |

### columns
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| — | — | không có (màn không có bảng; các dòng "tên · giá trị" giải thích ở mục con số) | — | `components/features/settings/settings-view.tsx:15-25` (danh sách tên/giá trị, không phải bảng) |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| backupButton | `settings.backup.button` | Tạo ngay một bản sao toàn bộ dữ liệu app, kiểm tra bản sao có lành không, rồi xoá bớt bản cũ, chỉ giữ các bản mới nhất. Bấm được cả khi đang có job chạy. | — | `components/features/settings/backup-button.tsx:11-30`; `lib/migrate/backup.ts:1-3,84-102`; `app/api/backup/route.ts:1-2`; test `tests/unit/pages/rate-limit-banner-and-backup.test.ts` "posts to /api/backup and shows the file name…"; Q6 phase 02 (không ghi số bản) |
| backupResult | `settings.backup.createdChecked {file: …, size: 41.2, integrity: ok}` | Xong thì dưới nút hiện tên bản sao, dung lượng và kết quả kiểm tra; "ok" là bản sao lành. Thỉnh thoảng nhờ người phụ trách chép bản sao lưu ra nơi khác. | — | `components/features/settings/backup-button.tsx:38-47`; `lib/migrate/backup.ts:57-65`; `README.md:91-92`; `guide-content-draft-vi.md` side.backup (đã duyệt, câu "chép sang ổ khác" đổi chủ ngữ vì app sẽ chạy trên máy chủ); Q4 |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| nStoreUrl | `settings.connection.storeUrl` | Trang web app quét; bình thường là lovepop.com. | — | `lib/fetch/fetch-config.ts:8-9`; `components/features/settings/settings-view.tsx:46` |
| nRate | `settings.connection.rate` | App gọi lovepop.com tối đa 2 lần mỗi giây; gọi nhanh hơn từng bị chặn 429. | — | `lib/fetch/fetch-config.ts:13`; `messages/vi/settings.json:7-8` |
| nPdpHtml | `settings.connection.pdpHtml` | Trang sản phẩm đã tải được dùng lại trong 2 giờ: quét lại trong 2 giờ thì không tải lại trang đó. Giữ ngắn vì nhãn khuyến mãi trên site đổi nhanh. | — | `lib/fetch/fetch-config.ts:23-24`; `components/features/settings/load-settings.ts:40`; `messages/vi/settings.json:9-10` |
| nSecret | `settings.connection.secretHeader` | Khoá riêng IT cấp để Cloudflare của lovepop.com cho công cụ đi qua; màn chỉ hiện trạng thái, không bao giờ hiện khoá. <b>Chưa cấu hình</b>: công cụ gọi như khách thường; <b>Có cấu hình nhưng sai định dạng</b>: job quét sẽ báo lỗi, báo lập trình viên. | — | `docs/dev-setup.md:179`; `components/features/settings/load-settings.ts:6-7,24-30`; `messages/vi/settings.json:11-17` |
| nTimezone | `settings.machine.timezone` | Múi giờ dùng để tính ngày lễ và khoảng 90 ngày sắp tới ở màn Season. | `/guide/season` | `messages/vi/settings.json:22`; `lib/season/holidays.ts:108`; `components/features/settings/load-settings.ts:41` |
| nOldSkuMax | `settings.thresholds.oldSkuMax {value: 5000}` | Dòng old_sku_max: SKU có phần số không lớn hơn mốc này là SKU cũ; quy tắc giá và mô tả nào phân biệt mẫu cũ, mẫu mới thì dùng mốc này. | — | `messages/vi/settings.json:43`; `lib/checks/price/index.ts:54`; `lib/checks/context.ts:50,63`; `lib/rules/schemas-price.ts:8` |
| nWreathNewMin | `settings.thresholds.wreathNewMin {value: 5500}` | Dòng wreath_new_min: wreath có số CP từ mốc này trở lên tính giá mới. | — | `messages/vi/settings.json:44`; `lib/checks/price/wreath-nesting.ts:18`; `lib/checks/price/index.ts:55` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stBackupFailed | `settings.backup.failed` | Thông báo đỏ kèm lý do; chưa có bản sao mới. Bấm lại; vẫn lỗi thì gửi lý do cho lập trình viên. | — | `components/features/settings/backup-button.tsx:25-27`; test `rate-limit-banner-and-backup.test.ts` "reports a failed backup in an error toast and can be retried" |
| stColumnsUnreadable | `settings.odooColumns.unreadable` | Bảng cột Odoo trong quy tắc đang lỗi, app không đọc được file Odoo mới. Báo lập trình viên; chi tiết ở trang Quy tắc. | `/rules` | `components/features/settings/settings-view.tsx:75-77`; `components/features/settings/load-settings.ts:36,45`; `lib/sources/odoo-validate.ts:57-69` |
| stRulesInvalid | — | Khối <b>Ngưỡng chung</b> biến mất và cuối trang có khung lỗi tiếng Anh: quy tắc đang lỗi. Báo lập trình viên. | `/rules` | `components/features/settings/settings-view.tsx:79-87`; `components/features/settings/load-settings.ts:46-47` |
| stLoadError | `errors.load.title` | Trang không đọc được cấu hình, lý do hiện ngay dưới. Tải lại trang; vẫn lỗi thì gửi lý do cho lập trình viên. | — | `app/(pages)/settings/page.tsx:19`; `components/features/shared/load-problem.tsx:11-21` |

## image-check — Kiểm tra ảnh

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `imageCheck.title` | (h1 "Hướng dẫn: " + tên màn) | — | `messages/vi/image-check.json:2` |
| description | — | Chuẩn bị ảnh cho Claude Code chấm, nhập kết quả về app và xem Claude Code chấm đúng tới đâu. | — | `messages/vi/image-check.json:3`; `components/features/image-check/image-check-workflow.tsx:17-36`; `app/(pages)/image-check/page.tsx:39` |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Kiểm tra ảnh so ảnh từng sản phẩm với tên, mô tả, chữ Cover/Inside và cấu hình, để bắt ảnh sai loại, sai chữ hay lẫn ảnh sản phẩm khác. Claude Code chấm; app chuẩn bị ảnh và lưu kết quả. | — | `messages/vi/image-check.json:3`; `docs/image-check/IMAGE_DESC_CHECK.md:35-40` |
| when | — | Làm sau khi đã quét collection. Vào từ thanh bên, hoặc từ dòng <b>Kiểm tra ảnh đang chờ</b> trên Dashboard. | `/guide/dashboard` | `app/(pages)/image-check/page.tsx:30-37`; `components/features/dashboard/todo-queue.tsx:52-57`; `messages/vi/dashboard.json:49` |
| next | — | Nhập xong thì mở từng sản phẩm để xem kết quả ảnh và bấm <b>Đúng</b> hoặc <b>Sai</b> cho từng mục chấm. | `/guide/product-detail` | `components/features/product-detail/image-check-slot.tsx:44`; `components/features/image-check/image-feedback-item.tsx:31-81`; E2E `image-check.spec.ts:65-71` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| step1 | `imageCheck.prepare.title` | Bước 1/3: chọn collection và phạm vi, app tải ảnh các sản phẩm cần chấm và soạn sẵn danh sách cho Claude Code. Nhãn cạnh tên bước cho biết đã có lô ảnh (<b>Đã có batch</b>) hay <b>Chưa chuẩn bị</b>. | `/image-check#image-step-1` | `components/features/image-check/prepare-step.tsx:36,81-135`; `components/features/image-check/step-panel.tsx:17-41`; `messages/vi/image-check.json:17-20`; `worker/jobs/image-prepare.ts:1-3` |
| step2 | — (tên bước có lệnh, Q1: không hiện khoá) | Bước 2/3 là việc duy nhất làm ngoài app: cho Claude Code chấm ảnh. Làm theo các dòng gợi ý trên màn; nút <b>Sao chép</b> chép sẵn câu lệnh cần gõ. | `/image-check#image-step-2` | `components/features/image-check/grade-step.tsx:12-49`; `messages/vi/image-check.json:67-82` (không chép lại lệnh, chỉ nói "làm theo dòng gợi ý"); Q1 |
| step2State | `imageCheck.grade.stateNeedsPrepare` · `imageCheck.grade.stateWaiting` · `imageCheck.grade.stateResults {n: 2, shown: 2}` | Nhãn cạnh tên bước 2: chưa có lô ảnh, đang chờ Claude Code chấm, hoặc đã có bao nhiêu file kết quả. | — | `components/features/image-check/grade-step.tsx:17-18,30-32` |
| step3 | `imageCheck.import.title` | Bước 3/3: app đọc các file kết quả Claude Code ghi ra, kiểm tra từng file rồi lưu. Chỉ một lỗi ở bất kỳ file nào là không lưu gì. | `/image-check#image-step-3` | `components/features/image-check/import-step.tsx:28,57-86`; `messages/vi/image-check.json:83-99`; `lib/image-check/import.ts:123-142` |
| batchSummary | — | Chuẩn bị xong, dưới bước 1 có dòng giờ chuẩn bị và bốn con số của lô ảnh (xem mục con số). | — | `components/features/image-check/batch-summary.tsx:7-30`; `components/features/image-check/prepare-step.tsx:134` |
| progress | `imageCheck.progress.title` | Bao nhiêu sản phẩm của collection đang chọn và các bubble của nó đã có kết quả ảnh, bao nhiêu còn chờ. | `/image-check#image-progress` | `components/features/image-check/progress-panel.tsx:13-76`; `components/features/image-check/image-check-api.ts:41-44` (luôn gồm bubble) |
| accuracy | `imageCheck.accuracy.title` | Claude Code chấm đúng bao nhiêu phần trăm, theo từng phiên bản cách chấm, tính từ các lần bấm <b>Đúng</b>/<b>Sai</b> ở trang sản phẩm. | `/image-check#image-accuracy` | `components/features/image-check/accuracy-table.tsx:17-66`; `lib/image-check/feedback.ts:109-125`; `messages/vi/image-check.json:131-134` |

### columns: Tiến độ kiểm tra ảnh (`imageCheck.progress.title`)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colCollection | `imageCheck.progress.columns.collection` | Dòng <b>Trang chính</b> là collection đang chọn; các dòng sau là bubble của nó, ghi tên bubble và handle. | — | `components/features/image-check/progress-panel.tsx:52-57`; `lib/image-check/status.ts:37-58`; `messages/vi/image-check.json:127` |
| colProducts | `imageCheck.progress.columns.products` | Số sản phẩm của collection đó theo lần quét gần nhất. | — | `components/features/image-check/progress-panel.tsx:60`; `lib/image-check/status.ts:49-52` |
| colPending | `imageCheck.progress.columns.pending` | Sản phẩm chưa có kết quả ảnh, hoặc có rồi nhưng tên, mô tả, chữ, ảnh hay cấu hình đã đổi từ lần chấm đó. | — | `components/features/image-check/progress-panel.tsx:61`; `lib/signoff/image-staleness.ts:33-43`; `lib/image-check/fingerprint.ts:21-27` |
| colChecked | `imageCheck.progress.columns.checked` | Thanh và số "đã check trên tổng" của collection đó. | — | `components/features/image-check/progress-panel.tsx:62` |

### columns: Độ chính xác theo phiên bản prompt (`imageCheck.accuracy.title`)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colVersion | `imageCheck.accuracy.columns.version` | Phiên bản bộ hướng dẫn chấm mà Claude Code dùng; cách chấm đổi thì phiên bản đổi. <b>Không có phiên bản</b>: kết quả nhập không kèm phiên bản, thường là lô cũ. | — | `lib/image-check/prompt-version.ts:1-9`; `lib/image-check/feedback.ts:31-33`; `components/features/image-check/accuracy-table.tsx:42-44` |
| colJudged | `imageCheck.accuracy.columns.judged` | Tổng số đánh giá Đúng hoặc Sai đang có cho các kết quả chấm bằng phiên bản đó. | — | `lib/image-check/feedback.ts:113-117` |
| colCorrect | `imageCheck.accuracy.columns.correct` | Số lần bấm Đúng. | — | `lib/image-check/feedback.ts:117` |
| colIncorrect | `imageCheck.accuracy.columns.incorrect` | Số lần bấm Sai; lớn hơn 0 thì chữ đỏ. | — | `lib/image-check/feedback.ts:117`; `components/features/image-check/accuracy-table.tsx:47` |
| colAccuracy | `imageCheck.accuracy.columns.accuracy` | Số Đúng chia số đã đánh giá, làm tròn phần trăm; màu theo dòng chú thích ngay dưới bảng. | — | `components/features/image-check/accuracy-cells.tsx:23-34`; `components/features/shared/format.ts:8-9` |
| colByCheck | `imageCheck.accuracy.columns.byCheck {check: Subject}` | Sáu cột, mỗi cột một mục chấm: Product type (đúng loại sản phẩm), Subject (nhân vật, con vật chính khớp tên), Cover text (chữ bìa), Inside text (chữ bên trong), Feature claims (tính năng như đèn, nhạc có thấy trong ảnh), Wrong images (lẫn ảnh sản phẩm khác). Mỗi ô ghi số đúng/sai; "–" là chưa ai đánh giá mục đó. | — | `components/features/image-check/accuracy-table.tsx:9-13,49-52`; `docs/image-check/IMAGE_DESC_CHECK.md:35-40` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| collectionPick | `imageCheck.prepare.collection` | Chọn collection, gõ để tìm; chỉ có collection đã quét và có sản phẩm. Đổi collection thì ba bước và bảng tiến độ đổi theo; ô bị khoá khi đang chuẩn bị. | — | `components/features/image-check/load-image-check.ts:24-31`; `components/features/image-check/prepare-step.tsx:53-57,89-98`; `components/features/image-check/image-check-workflow.tsx:22-36` |
| sentiment | `imageCheck.prepare.sentiment` | <b>Tất cả</b>, <b>Chỉ sentiment</b> hoặc <b>Bỏ sentiment</b>. Sản phẩm sentiment là sản phẩm có cấu hình Odoo chứa chữ "sentiment". | — | `components/features/image-check/prepare-step.tsx:100-105`; `lib/image-check/select.ts:30,39-40`; `messages/vi/image-check.json:27-32` |
| limit | `imageCheck.prepare.limit` | Chỉ lấy N sản phẩm đầu tiên theo thứ tự trên trang, sau khi đã bỏ sản phẩm không cần chấm; để trống là lấy hết. Nhận số nguyên từ 1 đến 10,000. | — | `components/features/image-check/prepare-step.tsx:31,61-65,106-112`; `lib/image-check/select.ts:50` |
| onlyChanged | `imageCheck.prepare.onlyChanged` | Mặc định được tích: bỏ qua sản phẩm đã chấm mà nội dung chưa đổi. Bỏ tích để chấm lại cả những sản phẩm đó. | — | `components/features/image-check/prepare-step.tsx:42,116-117`; `worker/jobs/image-prepare.ts:58`; `lib/image-check/select.ts:46` |
| bubbles | `imageCheck.prepare.bubbles` | Tích để gộp sản phẩm của các bubble vào cùng lô; sản phẩm có ở nhiều nơi chỉ lấy một lần. | — | `components/features/image-check/prepare-step.tsx:41,120-121`; `lib/image-check/select.ts:59-76` |
| prepareButton | `imageCheck.prepare.submit` | Bắt đầu chuẩn bị: nạp file Odoo mới nếu có, tải ảnh, soạn danh sách cho Claude Code. Chuẩn bị lại thì các file kết quả cũ bị cất đi, nên nhập kết quả lô trước rồi mới chuẩn bị lô mới. | — | `worker/jobs/image-prepare.ts:1-3,53-61`; `lib/image-check/manifest.ts:119`; `lib/image-check/batch-files.ts:31-35`; E2E `image-check.spec.ts:28-30` |
| copyButton | `imageCheck.grade.copy` | Chép câu lệnh trong ô xám để dán vào Claude Code. | — | `components/features/image-check/grade-step.tsx:20-27,39-45` |
| resultFile | `imageCheck.import.file` | Chỉ hiện khi có hơn một file kết quả: chọn nhập tất cả hay chỉ một file. Một sản phẩm có trong hai file thì lấy kết quả ở file sau. | — | `components/features/image-check/import-step.tsx:37-41,62-75`; `lib/image-check/import.ts:123-127` |
| importButton | `imageCheck.import.submit` | Lưu kết quả vào app; kết quả mới thay kết quả ảnh cũ của sản phẩm đó. Nút mờ khi chưa có file kết quả hoặc đang nhập. | — | `components/features/image-check/import-step.tsx:43-55,77-80`; `lib/image-check/import.ts:83-109`; E2E `image-check.spec.ts:55-63` |
| verdicts | `imageCheck.feedback.verdict.correct` · `imageCheck.feedback.verdict.incorrect` | Hai nút này nằm ở trang sản phẩm, không ở màn này; xem hướng dẫn trang sản phẩm. | `/guide/product-detail` | `components/features/product-detail/image-check-slot.tsx:44`; `messages/vi/image-check.json:154-157` |
| retry | `imageCheck.retry` | Hiện khi không đọc được tiến độ: bấm để đọc lại. | — | `components/features/image-check/progress-panel.tsx:20-25` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| nOption | `imageCheck.prepare.collectionOption {title: Advent Calendars, handle: advent-countdown-calendars, n: 24, shown: 24}` | Số sản phẩm của collection theo lần quét gần nhất. | — | `components/features/image-check/load-image-check.ts:28`; `components/features/image-check/prepare-step.tsx:47-50` |
| nHint | `imageCheck.progress.hint {checked: 12, n: 117, shown: 117}` | Đã check trên tổng, tính cả các bubble. | — | `components/features/image-check/progress-panel.tsx:19`; `lib/image-check/status.ts:54-56` |
| nChecked | `imageCheck.progress.checked` | Sản phẩm có kết quả ảnh còn khớp nội dung hiện tại. Sản phẩm có cấu hình không cần kiểm tra (gói đăng ký, dịch vụ…) cũng được tính vào đây dù không chấm. | — | `lib/image-check/status.ts:45,55`; `lib/views/image-row.ts:73-93` (bỏ cấu hình không kiểm tra khỏi "chờ"); `lib/domain/skip-configurations.ts:1-11`; Q2 |
| nPending | `imageCheck.progress.pending` · `imageCheck.progress.pendingSentiment` · `imageCheck.progress.pendingOther` | Sản phẩm chưa chấm hoặc nội dung đã đổi, tách thành sentiment và loại khác. Số này có thể không về 0: sản phẩm đã Done hoặc không có ảnh vẫn đếm ở đây nhưng bước Chuẩn bị bỏ qua chúng. | — | `lib/image-check/status.ts:45-56,60-72`; `lib/image-check/select.ts:43-48`; Q2 |
| nBatchFacts | `imageCheck.batch.products` · `imageCheck.batch.images` · `imageCheck.batch.uniqueImages` | Số sản phẩm và số ảnh trong lô. <b>Ảnh khác nhau</b> đếm ảnh giống hệt nhau một lần; Claude Code chỉ cần xem mỗi ảnh như vậy một lần. Ảnh được tải ở bề ngang 600 điểm ảnh. | — | `components/features/image-check/batch-summary.tsx:22-27`; `worker/jobs/image-prepare.ts:50-51`; `lib/image-check/job-payloads.ts:23` |
| nParts | `imageCheck.batch.parts` | Lô từ 15 sản phẩm trở xuống thì <b>Không chia</b>; nhiều hơn thì chia mỗi phần khoảng 25 sản phẩm để Claude Code chấm song song. | — | `lib/image-check/batch-files.ts:11-14,54-55`; `messages/vi/image-check.json:64-65,80` |
| nSkipped | `imageCheck.prepareOutcome.skipped {list: …}` | Chuẩn bị xong, dòng kết quả kể số sản phẩm bị bỏ qua và vì sao: đã Done, cấu hình không kiểm tra, đã check mà chưa đổi, hoặc không có ảnh. | — | `components/features/image-check/prepare-outcome.tsx:16-32`; `messages/vi/image-check.json:47-53`; `lib/image-check/select.ts:43-48` |
| nImageErrors | — (chữ trên màn `imageCheck.prepareOutcome.imageErrors` trùng gần hết câu giải thích) | Số ảnh không tải được; Claude Code sẽ không thấy những ảnh này. Bấm Chuẩn bị lần nữa để thử tải lại. | — | `components/features/image-check/prepare-outcome.tsx:30`; `worker/jobs/image-prepare.ts:65,69` |
| nImported | `imageCheck.importOutcome.imported` | Nhập xong: số sản phẩm vừa lưu, rồi bao nhiêu <b>Đạt</b>, <b>Lỗi</b>, <b>Kiểm thủ công</b>. Bên dưới là tối đa 20 sản phẩm không đạt, bấm tên để mở. | — | `components/features/image-check/import-outcome.tsx:15,21-50`; `messages/vi/common.json:3-5`; E2E `image-check.spec.ts:59-63` |
| nAccuracyColors | — (Q3: không ghi ngưỡng) | Màu cột Chính xác theo dòng chú thích ngay dưới bảng. Mỗi mục của mỗi kết quả chỉ có một đánh giá mới nhất: bấm nút khác thì đổi, bấm lại nút đang chọn thì bỏ và không còn được tính. Đánh giá của lần chấm trước vẫn tính cho phiên bản cũ. | — | `components/features/image-check/accuracy-cells.tsx:4-19`; `lib/image-check/feedback.ts:1-4,109-125`; Q3 (ngưỡng tạm, đọc ở `imageCheck.accuracy.legend`) |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stEmpty | `imageCheck.empty.title` | Chưa quét collection nào nên chưa có gì để chấm. Bấm <b>Mở Nguồn dữ liệu · Jobs</b>, quét một collection rồi quay lại. | `/guide/sources` | `app/(pages)/image-check/page.tsx:30-35`; `components/features/image-check/load-image-check.ts:28-29`; `messages/vi/image-check.json:4-8` |
| stNotPrepared | `imageCheck.grade.noBatch` | Collection này chưa có lô ảnh: làm bước 1 trước, nếu không Claude Code không có gì để chấm. | — | `components/features/image-check/grade-step.tsx:17,47`; `messages/vi/image-check.json:81` |
| stNothingToCheck | `imageCheck.prepareOutcome.none` | Lô 0 sản phẩm: đọc dòng bỏ qua để biết vì sao. Muốn chấm lại sản phẩm đã chấm thì bỏ tích ô "chỉ sản phẩm chưa check" rồi chuẩn bị lại. | — | `components/features/image-check/prepare-outcome.tsx:26`; `lib/image-check/select.ts:46` |
| stBatchBroken | — (chữ trên màn `imageCheck.batch.unreadable` có tên file) | Lô ảnh trên máy bị hỏng: bấm Chuẩn bị để tạo lại. | — | `components/features/image-check/batch-summary.tsx:11`; `messages/vi/image-check.json:57` |
| stNoResults | `imageCheck.import.stateNone` | Claude Code chưa ghi file kết quả nào. Chấm xong mà vẫn thấy dòng này thì tải lại trang: danh sách file chỉ đọc lại khi mở trang, đổi collection hoặc khi một job xong. | — | `components/features/image-check/use-image-check-status.ts:23-46`; `components/features/image-check/image-check-workflow.tsx:25,30-32`; E2E `image-check.spec.ts:45-47,55-57` (tải lại trang trước khi nhập) |
| stRefused | `imageCheck.import.refused` | Không kết quả nào được lưu, kể cả ở file không có lỗi; bên dưới liệt kê mọi lỗi (tiếng Anh), gom theo file. Nhờ Claude Code sửa đúng các lỗi đó rồi bấm <b>Nhập kết quả</b> lại. | — | `components/features/image-check/import-refusal.tsx:20-43`; `lib/image-check/import.ts:123-141`; E2E `image-check.spec.ts:44-53` "…refuse a broken results file…"; `guide-content-draft-vi.md` problem.imageImportRefused (đã duyệt) |
| stRefusedKinds | — | Lỗi có thể nằm ở cả file (không đọc được, sai khuôn) hoặc ở từng sản phẩm: sản phẩm không có trong app, ghi hai lần, thiếu mục chấm, chấm Lỗi hay Kiểm thủ công mà không ghi lý do, hoặc kết luận chung không khớp các mục. | — | `lib/image-check/import.ts:19-25,68-74`; `lib/image-check/validate.ts:31-91` |
| stProgressError | `imageCheck.progress.readFailed {error: …}` | Không đọc được tiến độ: bấm <b>Thử lại</b>; vẫn lỗi thì tải lại trang. | — | `components/features/image-check/progress-panel.tsx:20-25`; `messages/vi/image-check.json:11,111` |
| stNoFeedback | `imageCheck.accuracy.empty` | Chưa ai bấm Đúng/Sai: mở một sản phẩm đã có kết quả ảnh và đánh giá từng mục. | `/guide/product-detail` | `components/features/image-check/accuracy-table.tsx:23-24`; `messages/vi/image-check.json:134` |
| stCopyFailed | `imageCheck.grade.copyFailed` | Trình duyệt không cho chép: thông báo hiện sẵn câu lệnh, chọn rồi chép tay. | — | `components/features/image-check/grade-step.tsx:24-26`; `messages/vi/image-check.json:78-79` |
| stLoadError | `errors.load.title` | Trang không đọc được dữ liệu, lý do hiện ngay dưới. Tải lại trang; vẫn lỗi thì gửi lý do cho lập trình viên. | — | `app/(pages)/image-check/page.tsx:24`; `components/features/shared/load-problem.tsx:11-21` |

## Câu hỏi cho người duyệt
- **Q1 · Tên bước 2 có lệnh.** Tên bước 2 trên màn (`imageCheck.grade.title`) chứa câu lệnh Claude Code. Phase 11 hiện tên bằng khoá thì hướng dẫn sẽ in lại lệnh, trái luật "không chép lệnh". Nháp để cột khoá trống, chỉ viết "Bước 2/3" + "làm theo dòng gợi ý trên màn". Chọn: (A, đề xuất) giữ như nháp; (B) đổi chữ trên màn thành tên không có lệnh (vd "Chấm ảnh trong Claude Code"), việc của phase trang, không phải nhóm C. → Đáp (02/12): giữ như nháp (A): "Bước 2/3" không hiện khoá tên bước, chỉ nói làm theo dòng gợi ý trên màn, không chép lệnh.
- **Q2 · Con số tiến độ ảnh có chỗ khó hiểu.** Sản phẩm có cấu hình không kiểm tra được tính là **Đã check** dù không chấm; sản phẩm đã Done hoặc không có ảnh nằm mãi ở **Chờ check** vì bước Chuẩn bị bỏ qua chúng (`lib/image-check/status.ts:45,55`, `lib/views/image-row.ts:87`, `lib/image-check/select.ts:43-48`). Nháp giải thích đúng như code (dòng nChecked, nPending). Giữ hai câu đó, hay cắt cho gọn và báo lập trình viên xem lại cách đếm? → Đáp (02/12): giữ, giải thích đúng như màn đang đếm (giữ câu nChecked và nPending).
- **Q3 · Ngưỡng màu độ chính xác 95% / 80%** đang ghi "tạm, chưa chốt" trong code (`components/features/image-check/accuracy-cells.tsx:4`). Nháp chép số theo quyết định 6. Đồng ý, hay chỉ nói "theo dòng chú thích dưới bảng" để khỏi sửa khi ngưỡng đổi? → Đáp (02/12): không ghi số, chỉ trỏ tới dòng chú thích dưới bảng (sửa dòng nAccuracyColors, colAccuracy).
- **Q4 · Câu "chép bản sao lưu sang chỗ khác".** Bản tổng quan đã duyệt ghi "Thỉnh thoảng chép các bản sao lưu sang ổ khác". Vì app sẽ chạy trên máy chủ, nháp đổi thành "nhờ người phụ trách chép…". Giữ, bỏ hẳn, hay để nguyên như bản tổng quan? → Đáp (02/12): dùng ý "nhờ người phụ trách chép bản sao lưu ra nơi khác" (dòng backupResult); câu tương ứng ở bản tổng quan do agent chính sửa.
- **Q5 · Kiểm tra truy cập lovepop.com.** Bản tổng quan (Q9 phase 02) chưa mô tả nút này. Nhóm C mô tả từ code (`lib/jobs/check-access.ts:1-4`): gửi hai yêu cầu để IT so, kèm tuổi dữ liệu. Đồng ý đưa vào? → Đáp (02/12): đồng ý, giữ dòng Kiểm tra truy cập lovepop.com.
- **Q6 · Dòng đường dẫn ở Cài đặt.** Màn hiện đường dẫn thư mục dữ liệu, file database và chỗ cất bản sao lưu. Hướng dẫn không chép lại, chỉ nói "chỉ để lập trình viên tra khi hỗ trợ". Đồng ý? → Đáp (02/12): giữ như nháp.

## Cố ý bỏ
- **sources:** các thông báo bật lên ("Đã xếp job…", "Job hoàn tất", "Job thất bại", "Đã tải … lên, đang kiểm tra") — chỉ xác nhận việc vừa bấm; dòng "Đang đọc trạng thái job…"; "Máy chủ nhận file nhưng không trả mã job kiểm tra." (hiếm, lỗi kỹ thuật); loại job **Kiểm tra file Odoo** (`sources.jobTypes.odooValidate`): không job nào tạo loại này nữa (`worker/jobs/odoo-load.ts:1-3`, file được kiểm tra trong job **Nạp file Odoo**); **Check lại collection**, **Làm mới mùa**: không nút nào trên giao diện tạo hai loại này (mọi nút tạo job: `components/features/dashboard/data-age-bar.tsx:32`, `components/features/season/season-panel.tsx:78`, `components/features/collection-detail/collection-actions.tsx:30-31`, `app/(pages)/sources/page.tsx:56-58`, `components/features/sources/scan-job-form.tsx:44`, bước 1 và 3 của Kiểm tra ảnh), cột Loại chỉ nói "ví dụ".
- **settings:** dòng chú thích dưới trạng thái khoá Cloudflare (`settings.connection.secretNote`: chứa tên biến cấu hình); giá trị đường dẫn ở **Máy này** và **Sao lưu**; từng cặp trong bảng cột Odoo (dữ liệu kỹ thuật, tiếng Anh).
- **image-check:** dòng giới thiệu bước 1 và dòng giờ chuẩn bị (chứa tên thư mục, mã phiên bản); hai dòng gợi ý đầu của bước 2 và dòng giới thiệu bước 3 (chứa thư mục, lệnh — luật phase 06: không chép, chỉ "làm theo dòng gợi ý"); dòng "Batch chia … part" ở bước 2 (đã nói ở nParts); thông báo "Đang có job chuẩn bị/nhập … cho collection này" (giống sameJob ở sources); lỗi "Máy chủ trả về … sai dạng" (`imageCheck.errors.*`, lỗi kỹ thuật hiếm); phần Đúng/Sai chi tiết (ghi chú, bỏ đánh giá) thuộc trang sản phẩm, nhóm A.
