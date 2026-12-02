# Nháp trang con hướng dẫn — nhóm D (vi)
- **Trạng thái:** Duyệt 02/12 (người dùng duyệt cả 4 nhóm; câu trả lời ghi ở cuối từng câu hỏi)
- **Nguồn:** commit `4d26522` của pdp-audit-web (nhánh `main`). Cây làm việc chỉ có file chưa theo dõi ngoài phạm vi (`docs/pdp-check-mechanism.html`, `plans/`, `tests/unit/rules-edit/`); không file nào của trang Quy tắc/Báo cáo đang sửa dở. Đã xem dev server `127.0.0.1:3000` (dữ liệu dev, chỉ GET) ngày 2026-12-02; số ví dụ lấy từ đó.
- **Độ dài:** rules: ~2.700 âm tiết cột người đọc trước khi cắt; sau khi cắt theo Q7 còn ~2.420 (bộ đếm lúc nạp 02/12; mục tiêu ~2.180 không tới vì ước lượng tiết kiệm của Q7 cao hơn thực tế ~280) · reports: ~670 âm tiết (≈ 2 phút; mục tiêu ≤ 1.000; bộ đếm lúc nạp 02/12: 673)
- **Phụ thuộc:** plan `261202-0025` (sửa quy tắc trên giao diện) sẽ đổi phần "chỉ xem" → sửa `guide-screen-rules.json` cùng commit (§9 bước 6).

## rules — Quy tắc

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `rules.title` | (h1 "Hướng dẫn: Quy tắc") | — | `messages/vi/rules.json:2` |
| description | — | Xem app đang chấm sản phẩm theo quy tắc nào, quy tắc đang lỗi ở đâu và Odoo có giá trị gì mới. | — | `messages/vi/rules.json:3-8`; `app/(pages)/rules/history/page.tsx:29-31` |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | Trang <b>Quy tắc</b> cho biết app dựa vào đâu để ra <b>Đạt</b>, <b>Lỗi</b> hay <b>Kiểm thủ công</b>: giá chuẩn, mẫu tên, Cover/Inside của từng loại sản phẩm và mọi quy tắc kiểm tra. Trang chỉ để xem, không có nút sửa; thấy quy tắc sai thì báo lập trình viên. | `/rules` | `messages/vi/rules.json:2-3` (`rules.title`); `messages/vi/common.json:3-5` (`common.status.*`); `components/features/rules-reports/rules-viewer.tsx:10-11` ("Rules are never edited here"); `components/features/rules-reports/load-rules.ts:72-73` |
| when | — | Vào khi một dòng check ra kết quả lạ và bạn muốn biết quy tắc nói gì, khi Dashboard báo Odoo có giá trị chưa có trong quy tắc, hoặc khi có băng đỏ báo quy tắc lỗi. | `/rules/history#unknown-odoo-values` | `components/features/dashboard/unknown-odoo-values-banner.tsx:4-5,46`; `messages/vi/odoo-values.json:23-25`; `components/features/shared/rule-status.tsx:24-33` |
| tabs | — | Trang có bốn thẻ: <b>Hồ sơ sản phẩm</b> (quy tắc của từng loại sản phẩm), <b>Danh mục quy tắc</b> (mọi quy tắc kiểm tra), <b>Cấu hình chung</b> (thiết lập dùng chung) và <b>Lịch sử</b> (lỗi hiện tại, giá trị Odoo mới, các lần thay đổi). | `/rules` | `messages/vi/rules.json:4-9` (`rules.tabs.*`); `components/features/rules-reports/rules-section-tabs.tsx:17-33`; `components/features/rules-reports/rule-links.ts:10` |
| english | — | Văn bản quy tắc, lý do và chi tiết lỗi giữ tiếng Anh như quy tắc gốc; tên thẻ, cột, nút là tiếng Việt. | — | `messages/vi/rules.json:3`; `components/features/rules-reports/rule-issue-lines.tsx:20`; `components/features/rules-reports/rule-catalog-rule-card.tsx:35` (`lang="en"`) |
| origin | — | Quy tắc lấy từ bộ <b>File quy tắc gốc</b>. Khi file gốc đổi, app tự nhập lại và ghi một dòng <b>Đồng bộ từ file gốc</b> ở thẻ <b>Lịch sử</b>. | `/rules/history#change-sets` | `messages/vi/rules.json:105,188` (`rules.decision.originalRulesFile`, `rules.labels.changeSource.python-sync`); `lib/rules/rule-provenance-phrases.ts:7-11`; `lib/rules/import/ensure-rules-current.ts:1-15`; E2E `rules-browser.spec.ts:56-60` |
| decision | `rules.decision.plain {meta: rules.decision.originalRules, source: rules.decision.originalRulesFile}` | Dòng nhỏ có dấu tích cạnh một giá trị cho biết ai chốt giá trị đó, ngày nào, theo nguồn nào. <b>Quy tắc gốc</b> · <b>File quy tắc gốc</b> nghĩa là giữ nguyên như quy tắc gốc, chưa ai chốt lại. | — | `components/features/rules-reports/decision-label.tsx:8-28`; `components/features/rules-reports/rule-provenance-text.ts:13-22`; `messages/vi/rules.json:101-107`; E2E `rules-browser.spec.ts:23` |

## rules › product-types — Hồ sơ sản phẩm

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| ptProfile | — | Mỗi hồ sơ là bộ quy tắc của một cấu hình trong Odoo, ví dụ Bouquet. App đọc cấu hình của sản phẩm trong file Odoo rồi dùng hồ sơ cùng tên để chấm giá, tên và mô tả. | — | `components/features/rules-reports/rule-standard-view-model.ts:22-23` ("Exact Odoo configuration"); `lib/rules/standard/configurations-without-profile.ts:20` |
| ptGroupRow | `rules.productTypes.all {shown: 72}` | Hàng nút nhóm ngay dưới bốn thẻ: tất cả và từng nhóm (<b>Thiệp</b>, <b>Hoa</b>, <b>Pack / bundle</b>…), số trong ngoặc là số hồ sơ. | — | `app/(pages)/rules/page.tsx:59-68`; `messages/vi/rules.json:21,118-125`; E2E `rules-browser.spec.ts:14-15` |
| ptTable | `rules.tabs.productTypes` | Bảng mọi hồ sơ, mỗi dòng một loại sản phẩm, theo thứ tự trong quy tắc gốc. Khi lọc một nhóm, tiêu đề bảng đổi thành tên nhóm. | — | `app/(pages)/rules/page.tsx:51,72-80`; `components/features/rules-reports/rule-standard-view-model.ts:1-2` |
| ptOpenRow | — | Bấm tên cấu hình để mở dòng, bấm lần nữa để đóng. Bên trái là bảng giá; bên phải là tên, mô tả, ghi chú, quy tắc áp dụng và thay đổi gần nhất. | `/rules#product-types` | `components/features/rules-reports/product-type-row-detail.tsx:41-93`; E2E `rules-browser.spec.ts:20-21,31-41` |
| ptName | `rules.productTypes.detail.name` | Kiểu kiểm tên (<b>Mẫu riêng</b>, <b>Bộ mẫu chung</b> hoặc <b>Không kiểm tên</b>) và các mẫu tên. Nút tên bộ mẫu chung mở bộ đó ở <b>Cấu hình chung</b>. | `/rules/shared#shared-naming--pattern_sets` | `components/features/rules-reports/product-type-row-detail.tsx:15-39`; `components/features/rules-reports/product-type-detail-view-model.ts:80-83`; `messages/vi/rules.json:164-168` |
| ptDesc | `rules.productTypes.detail.description` | Cách kiểm dòng Cover và Inside của loại này; nghĩa từng giá trị xem ở cột <b>Cover / Inside</b>. | — | `components/features/rules-reports/product-type-row-detail.tsx:58-63`; `messages/vi/rules.json:32,37` |
| ptNotes | `rules.productTypes.detail.notes` | Ghi chú tiếng Anh đi kèm hồ sơ, nếu có. | — | `components/features/rules-reports/product-type-row-detail.tsx:64-71` |
| ptCatalog | `rules.productTypes.detail.catalogRules {shown: 27}` | Mã các quy tắc đang dùng áp cho loại này. Rê chuột lên mã để xem tên, bấm để mở quy tắc ở <b>Danh mục quy tắc</b>. | `/rules/catalog` | `components/features/rules-reports/product-type-row-detail.tsx:72-88`; `components/features/rules-reports/product-type-detail-view-model.ts:89-95`; E2E `rules-browser.spec.ts:25-28` |
| ptRecent | `rules.recent.heading` | Tối đa 5 lần đổi mới nhất của hồ sơ: lúc nào, nguồn nào, đổi chỗ nào (<b>cả đơn vị</b> là cả hồ sơ). <b>Xem lịch sử của hồ sơ này</b> mở thẻ <b>Lịch sử</b> đã lọc sẵn hồ sơ này. | `/rules/history#change-sets` | `components/features/rules-reports/recent-rule-changes.tsx:8-31`; `lib/views/rule-history-read-model.ts:14`; `messages/vi/rules.json:40,96-99` |
| ptIssues | — | Lỗi hay cảnh báo của hồ sơ hiện ngay dưới ô nó nói tới, kèm mã và câu tiếng Anh. | — | `components/features/rules-reports/rule-issue-view.ts:55-76`; `components/features/rules-reports/rule-issue-lines.tsx:6-33` |

### columns: Hồ sơ sản phẩm
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colConfiguration | `rules.productTypes.columns.configuration` | Tên cấu hình đúng như trong Odoo. Dòng nhỏ bên dưới là mã của dòng, dùng khi link thẳng tới hồ sơ. | — | `components/features/rules-reports/product-type-table.tsx:46-54`; `components/features/rules-reports/rule-links.ts:16,21` |
| colGroup | `rules.productTypes.columns.group` | Nhóm của hồ sơ. Cột này ẩn khi bạn đang xem một nhóm. | — | `components/features/rules-reports/product-type-table.tsx:55,70-73` |
| colPriceMethod | `rules.productTypes.columns.priceMethod` | Cách tìm giá chuẩn (xem phần con số bên dưới). Dấu – là hồ sơ không có phần giá. | — | `components/features/rules-reports/product-type-table.tsx:56`; `components/features/rules-reports/product-type-price-view-model.ts:140-143`; `messages/vi/rules.json:131-140` |
| colNamePattern | `rules.productTypes.columns.namePattern` | Tên bộ mẫu chung (như pack), hoặc mẫu riêng đầu tiên kèm "+N" khi còn N mẫu nữa. Dấu – là không có mẫu. | — | `components/features/rules-reports/product-type-table.tsx:13-23` |
| colCoverInside | `rules.productTypes.columns.coverInside` | <b>Tự xác định</b>: app tự xét, thẻ đơn (ví dụ Lovepop Card) phải có dòng Cover và Inside; <b>Bắt buộc</b>: luôn phải có; <b>Miễn</b>: không xét; <b>Miễn với SKU cũ</b>: thẻ có số SKU từ 5000 trở xuống không xét; <b>Chỉ mặt trước</b>: cần dòng Front thay cho Cover/Inside. Thiếu dòng cần có thì ra <b>Kiểm thủ công</b>, không bao giờ ra <b>Lỗi</b>. | `/rules/catalog#area-description` | `messages/vi/rules.json:141-147`; `lib/checks/description.ts:59-65,104-127`; `lib/rules/standard/schemas-product-type.ts:12-19`; `rules/catalog/description.yaml:18` (DESC-D2); `config/settings.yaml:6` |
| colWarnings | `rules.productTypes.columns.warnings` | Số lỗi cộng số cảnh báo của hồ sơ; ô trống là không có. Mở dòng để đọc từng cái. | `/rules/history#rule-issues` | `components/features/rules-reports/product-type-table.tsx:25-34`; `components/features/rules-reports/rule-standard-view-model.ts:32` |

### columns: bảng giá (trong dòng mở)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colPriceRow | — | Cột đầu mang tên bảng (<b>Giá</b>, <b>Các pack</b>, <b>Biến thể theo tên</b>…); mỗi dòng là một biến thể, gói hay cỡ, có khi kèm chữ nhỏ như "size: 3". | — | `components/features/rules-reports/product-type-price-tables.tsx:26-58`; `messages/vi/rules.json:152-163`; E2E `rules-browser.spec.ts:18-22` |
| colNonLicense | — (chữ cứng "Non-license", không khoá; viết thường theo Q4) | Cột Non-license: giá cho sản phẩm không bản quyền. | — | `components/features/rules-reports/product-type-price-tables.tsx:44` |
| colLicense | — (chữ cứng "License", không khoá; viết thường theo Q4) | Cột License: giá cho sản phẩm có bản quyền. "old $26 · new $24" là giá theo tuổi SKU: số SKU từ 5000 trở xuống dùng giá old. | — | `components/features/rules-reports/product-type-price-tables.tsx:17-18,45`; `lib/rules/standard/price-token.ts:13`; `config/settings.yaml:6`; dev: hồ sơ Bouquet |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| ctlGroup | `rules.tabCount {label: rules.labels.productTypeGroup.floral, shown: 9}` | Bấm một nhóm để chỉ xem nhóm đó; bấm <b>Tất cả</b> để xem lại mọi nhóm. Nhóm không có hồ sơ nào thì không có nút. | — | `app/(pages)/rules/page.tsx:33-41,59-68`; `messages/vi/rules.json:10,21` |
| ctlAudit | `rules.productTypes.audit` | <b>Có audit</b>: loại app kiểm giá, tên, mô tả. <b>Không audit</b>: loại app bỏ qua, mọi mục ra <b>Bỏ qua</b>. | `/rules/catalog#area-pre-check` | `app/(pages)/rules/page.tsx:30,53`; `messages/vi/rules.json:22,127-130`; `rules/catalog/pre-check.yaml:5` |
| ctlSearch | `rules.productTypes.search` | Gõ một phần tên cấu hình, không cần đúng hoa thường; bảng lọc ngay khi bạn ngừng gõ. | — | `components/features/rules-reports/rule-standard-view-model.ts:91-92,105-111`; `components/data-table/filter-bar.tsx:17-18,42-53` |
| ctlClear | `common.filter.clear` | Hiện khi đang lọc; bỏ ô <b>Audit</b> và ô tìm, giữ nhóm đang chọn. Bộ lọc nằm trong địa chỉ trang, nên gửi link là người khác thấy đúng bảng đó. | — | `components/data-table/filter-bar.tsx:22,55-60,120-124`; `lib/ui/use-url-filters.ts:30-32`; `messages/vi/common.json:54` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| numCounts | `rules.productTypes.hint {shown: 72}` | Số trong ngoặc ở hàng nút nhóm đếm mọi hồ sơ của nhóm, không đổi theo ô <b>Audit</b> hay ô tìm. Số cạnh tiêu đề bảng là số dòng đang hiện sau mọi bộ lọc. | — | `app/(pages)/rules/page.tsx:61,65,72`; `components/features/rules-reports/rule-standard-view-model.ts:82` |
| numCompare | — | Giá site bằng giá chuẩn thì <b>Đạt</b>, cao hơn thì <b>Lỗi</b>. Thấp hơn: SKU cũ (số SKU từ 5000 trở xuống) thì <b>Đạt</b>, SKU mới hoặc không xác định được tuổi SKU thì <b>Kiểm thủ công</b>. Không có giá chuẩn cho loại bản quyền của sản phẩm thì <b>Thiếu tham chiếu</b>. | `/rules/catalog#area-price` | `rules/catalog/price.yaml:91-104` (PRICE-COMPARE), `:107-122` (PRICE-REF-FIXED); `lib/checks/price/fixed-outcome.ts:69-80`; `config/settings.yaml:6` |
| numMethods | — | Cột <b>Cách tính giá</b> có tám cách tìm giá chuẩn, từ <b>Giá cố định</b> (một giá non-license, một giá license) tới <b>Theo sản phẩm cùng loại</b> (giá bán gặp nhiều nhất trong nhóm cùng loại trên site), và kết quả từng cách xem ở quy tắc PRICE-REF tương ứng trong <b>Danh mục quy tắc</b>. | `#catalog` | `messages/vi/rules.json:131-140` (`rules.labels.priceMethod.*`); `rules/catalog/price.yaml:107,124,141,158,173,190,207,224`; `tests/unit/pages/rule-standard-view-model.test.ts:55` — gộp 3 dòng theo Q7 |
| numNullPrice | — | <b>Chưa xác nhận</b>: chưa ai chốt giá này; <b>Không bán bản này</b>: loại này không bán bản đó. Cả hai đều là không có giá để so, nên sản phẩm loại đó ra <b>Thiếu tham chiếu</b> ở mục giá. | — | `components/features/rules-reports/null-price-label.tsx:5-14`; `messages/vi/rules.json:148-151`; `lib/rules/standard/price-token.ts:30-33`; `lib/checks/price/fixed-outcome.ts:69-80` |
| numExtraPrice | — | Dòng có nhãn <b>Kiểm thủ công</b> dưới bảng giá là giá được phép riêng: giá site đúng bằng số đó thì ra <b>Kiểm thủ công</b> thay vì <b>Lỗi</b> (ví dụ Bouquet & Sentiment Card $26). Bảng <b>Biến thể theo tên</b>: tiêu đề có từ khoá như Grand Bouquet thì dùng giá riêng của từ khoá. | `/rules/catalog#area-price` | `components/features/rules-reports/product-type-price-tables.tsx:77-91`; `rules/catalog/price.yaml:59,107-122`; `rules/retail_prices.yaml:77-82`; `messages/vi/rules.json:162` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| ptEmpty | `rules.productTypes.emptyTitle` | Không hồ sơ nào khớp nhóm, ô <b>Audit</b> và ô tìm đang chọn. Bỏ bớt bộ lọc hoặc bấm <b>Xóa bộ lọc</b>. | — | `app/(pages)/rules/page.tsx:77-79`; `messages/vi/rules.json:25-26`; dev `/rules?q=zzzz` |
| ptNoProfile | — | Sản phẩm có cấu hình không có trong bảng này thì giá và tên ra <b>Thiếu tham chiếu</b>. Danh sách các cấu hình đó nằm ở thẻ <b>Lịch sử</b>, khung <b>Giá trị Odoo mới</b>. | `/rules/history#unknown-odoo-values` | `lib/rules/standard/configurations-without-profile.ts:20`; `lib/views/unknown-odoo-values-read-model.ts:78-87`; `messages/vi/odoo-values.json:28,38` |

## rules › catalog — Danh mục quy tắc

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| catAreaRow | `rules.tabCount {label: "Giá", shown: 19}` | Hàng nút theo nhóm: <b>Kiểm trước</b>, <b>Giá</b>, <b>Tên</b>, <b>Mô tả</b>, <b>Mùa vụ</b>, <b>Ảnh</b>; số trong ngoặc là số quy tắc. Bấm để cuộn tới nhóm đó. | `/rules/catalog#area-price` | `app/(pages)/rules/catalog/page.tsx:22,36-42`; `messages/vi/rules.json:169-176` |
| catPreCheck | `rules.labels.catalogArea.pre-check` | Các quy tắc xét trước, có thể cho cả loạt mục ra <b>Bỏ qua</b> hay <b>Kiểm thủ công</b>, ví dụ loại không audit, hàng Flash Sale, sản phẩm không có trong file Odoo. | `/rules/catalog#area-pre-check` | `rules/catalog/pre-check.yaml:5,20,33` (PRE-NOT-AUDITED, PRE-FLASH-SALE, PRE-NOT-IN-ODOO); dev `/rules/catalog` |
| catCard | — | Mỗi quy tắc một khối: mã (như PRICE-COMPARE), trạng thái, tên tiếng Anh, các mục check nó chấm (đúng tên ở cột check trong collection), rồi một câu nói quy tắc để làm gì. Link tới mã quy tắc mở đúng khối đó. | `/rules/catalog#area-price` | `components/features/rules-reports/rule-catalog-rule-card.tsx:18-37`; `lib/domain/check-items.ts:76`; E2E `rules-browser.spec.ts:26-27` |
| catIssues | — | Lỗi của danh mục (nếu có) hiện ở đầu trang và dưới quy tắc bị lỗi. Chúng chỉ để báo, không làm dừng quét. | — | `app/(pages)/rules/catalog/page.tsx:43`; `components/features/rules-reports/rule-catalog-view-model.ts:47,66-67`; `lib/rules/load-all-rules.ts:60` ("shown, never blocking") |

### columns
Không có (thẻ này không có bảng; mỗi quy tắc là một khối, các ô của khối viết ở `controls`).

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| catStatus | `rules.labels.catalogStatus.active` | Quy tắc app đang dùng. <b>Tắt</b> là quy tắc không còn dùng, không nằm trong danh sách quy tắc áp dụng của hồ sơ; hiện chưa có quy tắc nào tắt. | — | `components/features/rules-reports/rule-catalog-rule-card.tsx:30-33`; `components/features/rules-reports/product-type-detail-view-model.ts:92`; `messages/vi/rules.json:177-180`; dev: 37/37 quy tắc "Đang dùng" |
| catOutcomes | `rules.catalog.outcomes` | Mỗi dòng là một kết quả có thể ra (<b>Đạt</b>, <b>Lỗi</b>, <b>Kiểm thủ công</b>…) và khi nào ra. Đây là chỗ đọc nhanh nhất để hiểu vì sao một dòng check ra kết quả ấy. | — | `components/features/rules-reports/rule-catalog-rule-card.tsx:39-47`; `messages/vi/rules.json:45` |
| catAppliesTo | `rules.catalog.appliesTo` | <b>Mọi hồ sơ audit</b>, <b>Hồ sơ không audit</b>, hoặc chỉ hồ sơ có một cách tính giá, kèm số hồ sơ. Bấm để mở danh sách, bấm tên một hồ sơ để mở nó ở <b>Hồ sơ sản phẩm</b>. | `/rules#product-types` | `components/features/rules-reports/rule-catalog-rule-card.tsx:48-66`; `lib/rules/catalog/rule-applies-to.ts:1-14`; `messages/vi/rules.json:46-52` |
| catParams | `rules.catalog.params` | Thiết lập quy tắc dùng tới. Nút bắt đầu bằng shared: mở đúng khoá ở <b>Cấu hình chung</b> (ví dụ ngưỡng SKU cũ); nút bắt đầu bằng profile: mở <b>Hồ sơ sản phẩm</b>, vì giá trị nằm trong từng hồ sơ. | `/rules/shared#shared-thresholds--old_sku_max` | `components/features/rules-reports/rule-catalog-rule-card.tsx:67-78`; `components/features/rules-reports/rule-catalog-view-model.ts:51-56`; E2E `rules-browser.spec.ts:44-49` |
| catParamInvalid | `rules.labels.catalogParamInvalid` | Hiện sau tham số app không đọc được; báo lập trình viên. | — | `components/features/rules-reports/rule-catalog-rule-card.tsx:24,73-74`; `messages/vi/rules.json:181` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| catCounts | `rules.catalog.hint {shown: 19}` | Số ở hàng nút và cạnh tên nhóm là số quy tắc của nhóm. Số ở <b>Áp dụng cho</b> là số hồ sơ quy tắc áp vào: quy tắc chung áp cho mọi hồ sơ có audit, quy tắc theo cách tính giá chỉ áp cho hồ sơ audit có đúng cách đó. | — | `app/(pages)/rules/catalog/page.tsx:39,45`; `lib/rules/catalog/rule-applies-to.ts:9-14`; `messages/vi/rules.json:44,46-47` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| catEmptyArea | — | Nhóm không có quy tắc nào thì không có nút và không có khung. | — | `app/(pages)/rules/catalog/page.tsx:30` |

## rules › shared — Cấu hình chung

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| shRow | — | Hàng nút tám phần, bấm để cuộn tới phần đó. Mỗi phần một khung; dòng xám cạnh tiêu đề nói phần đó chứa gì, trong khung là từng khoá (tên tiếng Anh) và giá trị. | `/rules/shared#shared-thresholds` | `app/(pages)/rules/shared/page.tsx:18,28-33`; `components/features/rules-reports/shared-unit-section.tsx:10-38`; `messages/vi/rules.json:192-212` |
| shThresholds | `rules.labels.sharedUnit.thresholds` | Ngưỡng dùng ở nhiều quy tắc: số SKU tối đa còn tính là cũ (đang là 5000), mốc tuổi vòng hoa (5000), số từ tối thiểu của đoạn mô tả (12). | `/rules/shared#shared-thresholds` | `config/settings.yaml:6,9`; `rules/catalog/description.yaml:4` (DESC-D1, `shared:thresholds.min_paragraph_words`); dev `/rules/shared` |
| shRecent | `rules.recent.heading` | Cuối mỗi khung, như ở hồ sơ. <b>Xem lịch sử</b> mở thẻ <b>Lịch sử</b> lọc sẵn phần này. | `/rules/history#change-sets` | `components/features/rules-reports/shared-unit-section.tsx:39-41`; `messages/vi/rules.json:58` |

### columns: bảng trong Cấu hình chung
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colSharedKey | `rules.shared.keyColumn` | Cột đầu của mọi bảng trong thẻ này: tên dòng, ví dụ tên dịp hay tên bộ mẫu. Các cột còn lại giữ tên tiếng Anh như trong quy tắc; danh sách đánh số giữ đúng thứ tự đã lưu. | — | `components/features/rules-reports/shared-value.tsx:31-61,63-81`; `messages/vi/rules.json:56`; E2E `rules-browser.spec.ts:50-53` |

### controls
Không có nút riêng; chỉ có hàng nút cuộn (ở `blocks`) và link (`Xem lịch sử`). Các nút tham số ở **Danh mục quy tắc** dẫn thẳng tới từng khoá ở đây.

### numbers
Không có (giá trị hiện đúng như đã lưu, không tính thêm).

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| shNotSet | `rules.shared.notSet` | Khoá chưa có giá trị. Nếu cả một phần hiện toàn chữ này, phần đó không đọc được; lý do hiện ở đầu khung, báo lập trình viên. | — | `components/features/rules-reports/shared-value.tsx:66`; `components/features/rules-reports/shared-units-view-model.ts:37`; `messages/vi/rules.json:57` |

## rules › history — Lịch sử

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| hiIssues | `rules.history.issuesTitle` | Mọi lỗi và cảnh báo hiện có của quy tắc, gộp theo mã; nhóm <b>Lỗi</b> đứng trước nhóm <b>Cảnh báo</b>. Bấm một nhóm để xem từng dòng; dòng có link tới đúng hồ sơ hay phần cấu hình. | `/rules/history#rule-issues` | `components/features/rules-reports/rule-issues-panel.tsx:10-43`; `components/features/rules-reports/rule-issue-view.ts:84-95`; `messages/vi/rules.json:66,182-186` |
| hiOdoo | `odooValues.block.title` | Giá trị trong file Odoo mà quy tắc chưa nhắc tới, và cấu hình chưa có hồ sơ. Dashboard dẫn tới đây khi báo có giá trị mới; dòng nhỏ đầu khung là file Odoo đang nạp. | `/rules/history#unknown-odoo-values` | `components/features/rules-reports/unknown-odoo-values-block.tsx:12-33`; `lib/views/unknown-odoo-values-read-model.ts:1-6`; `messages/vi/odoo-values.json:28,31`; E2E `rules-browser.spec.ts:65` |
| hiSets | `rules.history.changeSets` | Mọi lần quy tắc được đổi, mới nhất ở trên, 50 lần một trang. | `/rules/history#change-sets` | `app/(pages)/rules/history/page.tsx:57-63`; `lib/views/rule-history-read-model.ts:12,62-68`; `messages/vi/rules.json:64` |
| hiSourceFiles | `rules.sourceFiles.title` | Bộ file gốc app nhập quy tắc vào, chỉ để xem. Mỗi dòng: tên file, file chứa gì, <b>Hợp lệ</b> hay <b>Sai định dạng</b>, lúc sửa lần cuối; bấm để xem nội dung. | `/rules/history#source-files` | `components/features/rules-reports/python-source-block.tsx:9-16`; `components/features/rules-reports/rules-viewer.tsx:9-44`; `messages/vi/rules.json:108-116,192-202`; E2E `rules-browser.spec.ts:66` |

### columns: Giá trị Odoo mới
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colField | `odooValues.block.columns.field` | Trường của Odoo: <b>Cấu hình</b>, <b>Người nhận</b>, <b>Dịp</b>, <b>License</b>…; dòng nhỏ bên dưới là tên trường gốc. | — | `components/features/rules-reports/unknown-odoo-values-block.tsx:48-51`; `messages/vi/odoo-values.json:2-11` |
| colValue | `odooValues.block.columns.value` | Giá trị đúng như trong Odoo. | — | `components/features/rules-reports/unknown-odoo-values-block.tsx:52` |
| colProducts | `odooValues.block.columns.products` | Số sản phẩm mang giá trị này lần gần nhất app thấy nó; với cấu hình chưa có hồ sơ là số sản phẩm trong file Odoo đang nạp. | — | `lib/views/unknown-odoo-values-read-model.ts:24-25,78-86` |
| colNote | `odooValues.block.columns.note` | <b>Chưa có hồ sơ</b>: cấu hình chưa có ở <b>Hồ sơ sản phẩm</b>, sản phẩm của nó ra <b>Thiếu tham chiếu</b> ở giá và tên. <b>Mới</b>: lần nạp Odoo thấy giá trị mà quy tắc chưa nhắc; <b>Chỉ ở lần nạp cũ</b>: file đang nạp không còn giá trị này. | — | `components/features/rules-reports/unknown-odoo-values-block.tsx:55-64`; `lib/views/unknown-odoo-values-read-model.ts:26-38`; `lib/rules/standard/configurations-without-profile.ts:20`; `messages/vi/odoo-values.json:38-40` |

### columns: Các lần thay đổi
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colId | `rules.history.columns.id` | Số thứ tự lần thay đổi. | — | `components/features/rules-reports/rule-history-table.tsx:92`; `messages/vi/rules.json:69` |
| colAt | `rules.history.columns.at` | Lúc ghi lần thay đổi. | — | `components/features/rules-reports/rule-history-table.tsx:93`; `messages/vi/rules.json:70` |
| colActor | `rules.history.columns.actor` | Ai đổi. Lần đồng bộ tự động ghi tên hệ thống thay cho tên người. | — | `components/features/rules-reports/rule-history-table.tsx:94`; `lib/rules/import/ensure-rules-current.ts:105`; dev `/rules/history` |
| colSource | `rules.history.columns.source` | <b>Đồng bộ từ file gốc</b>: app tự nhập khi file gốc đổi; <b>Nâng cấp</b>: app đổi cách lưu quy tắc sang dạng mới. Dòng mã nhỏ bên dưới để lập trình viên đối chiếu. | — | `components/features/rules-reports/rule-history-table.tsx:95-98`; `lib/rules/schema-upgrades/upgrade-stored-rules.ts:3,73`; `messages/vi/rules.json:187-191` |
| colReason | `rules.history.columns.reason` | Vì sao đổi. Lý do app tự ghi được dịch sang tiếng Việt; lý do người gõ giữ nguyên. | — | `components/features/rules-reports/rule-history-table.tsx:99,120-125`; `components/features/rules-reports/rule-provenance-text.ts:28-32`; `messages/vi/rules.json:91-94` |
| colChangeCount | `rules.history.columns.changeCount` | Số chỗ bị đổi trong lần đó. | — | `components/features/rules-reports/rule-history-table.tsx:100`; `lib/views/rule-history-read-model.ts:57` (đếm dòng thay đổi) |
| colOpen | `rules.history.open` | Hiện chi tiết lần đó ngay dưới dòng; bấm <b>Đóng</b> để thu lại. Mỗi lúc mở được một lần thay đổi. | `/rules/history#change-sets` | `components/features/rules-reports/rule-history-table.tsx:101-111`; `messages/vi/rules.json:75-78`; E2E `rules-browser.spec.ts:61-63` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| ctlUnit | `rules.history.unit` | Chọn một hồ sơ hay phần cấu hình chung (gõ để tìm) để chỉ xem các lần đổi có chạm tới nó; mở chi tiết cũng chỉ hiện phần đó. | — | `app/(pages)/rules/history/page.tsx:41`; `lib/views/rule-history-read-model.ts:44-52`; `components/features/rules-reports/load-rule-standard.ts:96` |
| ctlSource | `rules.history.source` | Chỉ xem các lần đổi từ một nguồn. | — | `app/(pages)/rules/history/page.tsx:42`; `lib/views/rule-history-read-model.ts:51-52` |
| ctlPager | — | <b>Trang trước</b> và <b>Trang sau</b> chỉ hiện khi có hơn 50 lần thay đổi. | — | `components/features/listing/listing-pager.tsx:17-45`; `lib/views/rule-history-read-model.ts:12`; `messages/vi/listing.json:31-36` |
| ctlSourceFile | `rules.sourceFiles.valid` | Bấm tên file để xem nội dung đúng như đang lưu, bấm lần nữa để đóng. File <b>Sai định dạng</b> tự mở sẵn kèm dòng lỗi. | — | `components/features/rules-reports/rules-viewer.tsx:21-38` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| numIssues | — | Số cạnh <b>Lỗi và cảnh báo hiện hành</b> là tổng số dòng lỗi và cảnh báo; số cạnh mỗi mã là số dòng của mã đó. Loại chỉ để thông tin không hiện ở đây. | — | `components/features/rules-reports/rule-issues-panel.tsx:13,15,31`; `components/features/rules-reports/rule-issue-view.ts:38-39`; dev: 14 = 12 + 1 + 1 |
| numOdoo | `odooValues.block.hintPartial {listed: 50, shown: 63}` | Khung liệt kê tối đa 50 giá trị; có nhiều hơn thì số cạnh tiêu đề ghi số đang liệt kê trên tổng số. Xếp theo trường, trong mỗi trường giá trị nhiều sản phẩm đứng trước. | — | `lib/views/unknown-odoo-values-read-model.ts:20,88-91`; `components/features/rules-reports/unknown-odoo-values-block.tsx:25-26`; `messages/vi/odoo-values.json:29-30` |
| numSets | — | Số cạnh <b>Các lần thay đổi</b> là tổng số lần khớp bộ lọc. | — | `app/(pages)/rules/history/page.tsx:57`; `lib/views/rule-history-read-model.ts:63` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| hiNoIssues | `rules.history.issuesEmpty` | Quy tắc không có lỗi hay cảnh báo nào; không cần làm gì. | — | `components/features/rules-reports/rule-issues-panel.tsx:39-41`; `messages/vi/rules.json:67` |
| hiNewValues | `odooValues.block.isNew` | Có dòng ở <b>Giá trị Odoo mới</b>: nếu đó là hàng thật cần kiểm (nhất là dòng <b>Chưa có hồ sơ</b>), báo lập trình viên bổ sung quy tắc. Tới khi có quy tắc, sản phẩm đó ra <b>Thiếu tham chiếu</b>. | — | `lib/rules/standard/configurations-without-profile.ts:20`; `guide-content-draft-vi.md` `problem.odooNewValues` (Q5 đã duyệt) |
| hiNoOdooValues | `odooValues.block.empty` | Mọi giá trị trong file Odoo đều đã có trong quy tắc. | — | `components/features/rules-reports/unknown-odoo-values-block.tsx:71-73`; `messages/vi/odoo-values.json:41` |
| hiNoChanges | `rules.history.empty` | Không lần đổi nào khớp bộ lọc; đổi hoặc bỏ bộ lọc. | — | `app/(pages)/rules/history/page.tsx:61`; `messages/vi/rules.json:65` |
| hiRejected | `rules.history.rejected` | Link có bộ lọc không còn đúng (ví dụ hồ sơ đã bỏ); app bỏ bộ lọc đó, ghi tên nó ngay dưới rồi hiện như chưa lọc. | — | `app/(pages)/rules/history/page.tsx:50-54`; `lib/views/rule-history-filter.ts:1-6,30-45`; `tests/unit/pages/rules-standard-pages.test.ts:125`; dev `/rules/history?unit=bogus` |
| hiFileInvalid | `rules.sourceFiles.invalid` | Một file gốc sai định dạng thì lần nhập sau không chạy và trang Quy tắc hiện băng vàng (xem tình huống chung bên dưới). Báo lập trình viên, gửi kèm dòng lỗi của file. | — | `components/features/rules-reports/load-rules.ts:26,69-73`; `components/features/rules-reports/rules-viewer.tsx:22,33` |

## rules › states (chung cả 4 thẻ)
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stStale | `rules.state.staleTitle` | Lần nhập quy tắc mới bị lỗi: trang vẫn hiện bộ quy tắc tốt gần nhất, nhưng quét và kiểm tra tạm dừng để không chấm theo quy tắc cũ; nạp file Odoo vẫn được. Báo lập trình viên, gửi kèm khung chữ tiếng Anh trong băng. | — | `components/features/rules-reports/rules-state-banner.tsx:14-24`; `components/features/rules-reports/rules-page-state.ts:5-7,32`; `lib/rules/load-all-rules.ts:6-10`; `messages/vi/rules.json:12` — câu dài trong băng không chép, xem Q1 |
| stEmpty | `rules.state.emptyTitle` | App chưa có quy tắc nào: các bảng trống và không quét được. Báo lập trình viên ngay. | — | `components/features/rules-reports/rules-page-state.ts:5,31`; `messages/vi/rules.json:13,16` |
| stInvalid | `errors.rules.noticeTitle` | Một phần quy tắc có lỗi chặn, nút quét và kiểm tra ở mọi trang bị khoá. Chép khung chữ tiếng Anh ngay dưới (mỗi dòng một lỗi) gửi lập trình viên; băng mất là quét lại được. | — | `components/features/shared/rule-status.tsx:21-33`; `components/features/shared/job-launcher.tsx:44`; `messages/vi/errors.json:19-22`; `tests/unit/pages/rules-standard-pages.test.ts:130` |
| stLoadError | `errors.load.title` | Trang không đọc được dữ liệu; dòng dưới nói lý do. Tải lại trang, vẫn lỗi thì gửi lý do cho lập trình viên. | — | `components/features/shared/load-problem.tsx:11-21`; `app/(pages)/rules/page.tsx:46`; `messages/vi/errors.json:15-17` |
| stRuleWrong | — | Thấy quy tắc sai mà trang không cho sửa: ở trang sản phẩm, tích ô <b>Quy tắc sai</b> trên dòng check đó (dòng sẽ vào danh sách ở <b>Báo cáo</b>), rồi báo lập trình viên. | `/reports#rule-wrong` | `messages/vi/product-detail.json:25`; `components/features/rules-reports/load-reports.ts:34`; `guide-content-draft-vi.md` `step3b` |

## reports — Báo cáo

### head
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| title | `reports.title` | (h1 "Hướng dẫn: Báo cáo") | — | `messages/vi/reports.json:2` |
| description | — | Tải Excel theo phạm vi và bộ lọc, xem các dòng bị báo quy tắc sai. | — | `messages/vi/reports.json:3-6,30-31` |

### purpose
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| what | — | <b>Báo cáo</b> có hai việc: tải file Excel kết quả check theo phạm vi bạn chọn, và xem mọi dòng đã bị đánh dấu <b>Quy tắc sai</b>. | `/reports` | `app/(pages)/reports/page.tsx:18-35`; `messages/vi/reports.json:2,31` |
| when | — | Vào khi cần gửi kết quả cho người khác, hoặc khi gom các dòng nghi quy tắc sai để báo lập trình viên. Trong một collection đã có sẵn nút <b>Xuất Excel</b> riêng. | `/guide/collection-detail#controls` | `messages/vi/collection-detail.json:11`; `components/features/rules-reports/rule-wrong-list.tsx:18` |

### blocks
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| blkExport | `reports.export.title` | Khung chọn phạm vi và bộ lọc rồi tải file; file có <b>một sheet cho mỗi nhóm check, kèm sheet tổng</b>. | `/reports#report-export` | `app/(pages)/reports/page.tsx:29-31`; `messages/vi/reports.json:4-7` |
| blkRuleWrong | `reports.ruleWrong.title` | Mọi dòng check đã bị tích <b>Quy tắc sai</b> ở trang sản phẩm, dòng cập nhật gần nhất ở trên. | `/reports#rule-wrong` | `components/features/rules-reports/rule-wrong-list.tsx:18-61`; `components/features/rules-reports/load-reports.ts:34` |
| blkRuleBanner | `errors.rules.noticeTitle` | Băng đỏ ở đầu trang khi quy tắc có lỗi; xem cách xử lý ở trang hướng dẫn Quy tắc. | `/guide/rules#states` | `app/(pages)/reports/page.tsx:28`; `components/features/shared/rule-status.tsx:24-33` |

### columns: Quy tắc sai
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| colProduct | `reports.ruleWrong.columns.product` | Tên sản phẩm, bấm để mở trang sản phẩm; dòng nhỏ bên dưới là SKU hoặc handle. Không tìm thấy sản phẩm thì chỉ hiện chữ, không bấm được. | `/guide/product-detail` | `components/features/rules-reports/rule-wrong-list.tsx:39-46`; `components/features/rules-reports/load-reports.ts:35-44` |
| colCheck | `reports.ruleWrong.columns.check` | Tên mục check bị báo, giữ tiếng Anh như trong collection (ví dụ Name – pattern). | — | `components/features/rules-reports/rule-wrong-list.tsx:47`; `lib/domain/check-items.ts:29-31,76` |
| colReview | `reports.ruleWrong.columns.review` | Review của dòng đó: <b>Ổn</b>, <b>Cần sửa</b>, <b>Đã sửa</b> hoặc <b>Chưa review</b>. | — | `components/features/rules-reports/rule-wrong-list.tsx:48`; `components/status/review-badge.tsx:10-26`; `messages/vi/common.json:11-14` |
| colNote | `reports.ruleWrong.columns.note` | Ghi chú đã gõ ở dòng đó; dấu – là không có. | — | `components/features/rules-reports/rule-wrong-list.tsx:49` |
| colUpdated | `reports.ruleWrong.columns.updated` | Lần cuối review của dòng này được lưu. | — | `components/features/rules-reports/rule-wrong-list.tsx:50`; `components/features/rules-reports/load-reports.ts:34,55` |

### controls
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| ctlScopeAll | `reports.form.scopeAll` | Gồm các collection đã quét ít nhất một lần, giống nút <b>Xuất Excel mọi collection đã quét</b> trên Dashboard. Phạm vi này luôn lấy mọi dòng, kể cả sản phẩm đã Done; các bộ lọc bên cạnh không có tác dụng. | — | `components/features/rules-reports/report-form.tsx:20-29`; `app/api/export/route.ts:1-4,36-38`; `lib/export/build-workbook.ts:23,35,71-74`; `messages/vi/dashboard.json:4` (Q3: viết thẳng) |
| ctlScopeCollection | `reports.form.scopeCollection` | Hiện thêm ô <b>Collection</b>: gõ để tìm, danh sách gồm mọi collection app đã biết, xếp theo tên. Chưa chọn thì chưa có nút tải, chỉ có dòng <b>Chọn collection để tải Excel.</b> | — | `components/features/rules-reports/report-form.tsx:47,60-73,116-117`; `components/features/rules-reports/load-reports.ts:33`; `messages/vi/reports.json:11,13-16,26` |
| ctlScopeSeason | `reports.form.scopeSeason` | Hiện thêm ô <b>Mùa</b> để chọn dịp. File chứa phần B của dịp đó (sản phẩm Odoo của dịp chưa nằm trong collection nào của dịp), giống bảng trên trang dịp; danh sách dịp lấy từ phần <b>Mùa vụ</b> ở <b>Cấu hình chung</b>. | `/guide/season-detail` | `components/features/rules-reports/report-form.tsx:74-87`; `app/api/export/route.ts:2,26-31`; `lib/views/season-view.ts:28-32`; `components/features/rules-reports/load-reports.ts:45-50`; `messages/vi/reports.json:12,17-20` |
| ctlArea | `reports.form.area` | Chỉ lấy dòng của một nhóm check: Price, Name, Description, Image-Description (thêm Season khi chọn <b>Một mùa</b>). <b>Tất cả</b> lấy mọi nhóm. | — | `components/features/rules-reports/report-form.tsx:88-94`; `lib/domain/check-items.ts:65`; `lib/views/listing.ts:26-30` |
| ctlStatus | `reports.form.status` | Chỉ giữ sản phẩm có ít nhất một dòng ra kết quả này trong nhóm check đã chọn. | — | `components/features/rules-reports/report-form.tsx:95-101`; `lib/views/listing.ts:41,43` |
| ctlReview | `reports.form.review` | Chỉ giữ sản phẩm có dòng đã review như chọn. <b>Chưa review (có vấn đề)</b>: sản phẩm còn dòng có vấn đề chưa ai review. | — | `components/features/rules-reports/report-form.tsx:102-109`; `lib/views/listing.ts:44-45`; `messages/vi/reports.json:23-24` |
| ctlIssues | `reports.form.issues` | Chỉ giữ sản phẩm có ít nhất một dòng <b>Lỗi</b>, <b>Kiểm thủ công</b> hoặc <b>Thiếu tham chiếu</b>. | — | `components/features/rules-reports/report-form.tsx:111-115`; `lib/views/listing.ts:42`; `lib/views/items.ts:11-13` |
| ctlDownload | `reports.form.download` | Tạo file rồi tải về; trong lúc tạo, biểu tượng nút quay vòng. Xong thì hiện thông báo đã tải kèm tên file; lỗi thì hiện <b>Không tải được file Excel</b>, bấm lại là được. | — | `components/features/shared/excel-download-link.tsx:20-60`; `messages/vi/common.json:101-104` |

### numbers
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| numRuleWrong | `reports.ruleWrong.hint {shown: 0}` | Số dòng trong danh sách <b>Quy tắc sai</b>. | — | `components/features/rules-reports/rule-wrong-list.tsx:22`; `messages/vi/reports.json:32` |
| numFilterLogic | — | Bộ lọc chọn theo sản phẩm: sản phẩm khớp thì file có mọi dòng của nó trong nhóm check đã chọn, kể cả dòng <b>Đạt</b>. Với <b>Một collection</b> và <b>Một mùa</b>, sản phẩm đã Done không có trong file. | — | `lib/views/listing.ts:26-47`; `lib/export/build-workbook.ts:53-54`; `lib/views/filters.ts:10-12,45` |
| numSheets | — | Sheet tổng có mỗi collection (hoặc dịp) một dòng: số sản phẩm, số đã Done, số sản phẩm chưa Done có lỗi, cần kiểm thủ công, thiếu tham chiếu, ảnh chờ chấm và lần quét cuối tính trên cả collection, không theo bộ lọc; riêng số dòng đã xuất theo bộ lọc. Như vậy ở cả file mọi collection lẫn file một collection; mỗi nhóm check một sheet, mỗi dòng check một hàng, tên cột tiếng Anh. | — | `lib/export/build-workbook.ts:44-69`; `lib/export/sheet-style.ts:12-17`; E2E `export.spec.ts:34-42` |

### states
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| stNoRuleWrong | `reports.ruleWrong.emptyTitle` | Chưa có dòng nào bị báo. Muốn báo: mở trang sản phẩm, tích ô cột <b>Quy tắc sai</b> ở dòng check đó; bỏ tích thì dòng rời danh sách. | `/guide/product-detail#columns` | `components/features/rules-reports/rule-wrong-list.tsx:56-58`; `messages/vi/reports.json:42-43`; `messages/vi/product-detail.json:25,28-29`; `components/features/rules-reports/load-reports.ts:34` |
| stNeedPick | `reports.form.pickSeason` | Đã chọn <b>Một collection</b> hoặc <b>Một mùa</b> mà chưa chọn tên: chọn trong ô vừa hiện thì nút tải mới ra. | — | `components/features/rules-reports/report-form.tsx:47,116-120`; `messages/vi/reports.json:26-27` |
| stEmptyFile | — | Bộ lọc không khớp sản phẩm nào thì file vẫn tải được, các sheet nhóm check chỉ có dòng tiêu đề; sheet tổng vẫn có số của cả collection, cột số dòng đã xuất là 0. Nới bộ lọc rồi tải lại. | — | `lib/export/build-workbook.ts:46-48,51-65` |
| stNoSeasons | `reports.form.seasonEmpty` | Ô <b>Mùa</b> không có dịp nào khi phần <b>Mùa vụ</b> của quy tắc đang lỗi; xem băng đỏ đầu trang. | `/rules/shared#shared-seasons` | `components/features/rules-reports/load-reports.ts:26-28,45-50`; `messages/vi/reports.json:20` |
| stLoadError | `errors.load.title` | Trang không đọc được dữ liệu; dòng dưới nói lý do. Tải lại, vẫn lỗi thì gửi lý do cho lập trình viên. | — | `app/(pages)/reports/page.tsx:22`; `components/features/shared/load-problem.tsx:11-21` |

## Câu hỏi cho người duyệt (Q1…)
- **Q1 · Câu dài trong băng "quy tắc tốt gần nhất".** Chữ trên màn (`rules.state.message.RULES_STALE`) có đường dẫn thư mục sao lưu trên máy và nhắc "theo hướng dẫn" khôi phục — trong app không có hướng dẫn đó. Nháp **không chép** câu này, chỉ nói "báo lập trình viên, gửi kèm khung chữ tiếng Anh". Đồng ý? Có muốn sửa chữ UI (ngoài plan này) để bỏ đường dẫn không? → Đáp (02/12): Đồng ý giữ như nháp: không chép câu dài trong băng, chỉ nói báo lập trình viên kèm khung chữ tiếng Anh.
- **Q2 · Nguồn "Dữ liệu gốc" (`rules.labels.changeSource.seed`).** Có trong bộ lọc **Nguồn** nhưng hiện không chỗ nào trong app ghi nguồn này. Nháp **bỏ** khỏi dòng `colSource` (chỉ giải thích **Đồng bộ từ file gốc** và **Nâng cấp**). Giữ bỏ, hay thêm một câu "hiện chưa dùng"? (`lib/rules/history/write-rule-change-set.ts:16`; tìm `'seed'` trong `lib/` chỉ ra dòng khai báo.) → Đáp (02/12): Không nói tới "Dữ liệu gốc"; giữ nó ngoài hướng dẫn.
- **Q3 · Báo cáo, phạm vi "Mọi collection đã quét" bỏ qua bộ lọc.** Code tải mọi dòng (kể cả Done) dù đã chọn Nhóm check/Kết quả/Review/Chỉ sản phẩm có vấn đề (`app/api/export/route.ts:36-38`, `lib/export/build-workbook.ts:23,35`). Nháp nói thẳng điều đó (`ctlScopeAll`). Đồng ý viết vậy, hay sửa app (ẩn/khoá bộ lọc khi chọn phạm vi này) trước rồi đổi câu? → Đáp (02/12): Viết thẳng như nháp: phạm vi "Mọi collection đã quét" bỏ qua các bộ lọc và lấy cả dòng đã Done.
- **Q4 · Chữ cứng không có khoá:** tiêu đề cột "Non-license", "License" và nhãn nhỏ "single_item" trong bảng giá (`product-type-price-tables.tsx:44-45,75`). Không có khoá nên hướng dẫn không in đậm được (test tên đậm sẽ bắt). Giữ chữ thường như nháp, hay thêm khoá vào `rules.json` (ngoài plan này)? Nháp không nhắc nhãn "single_item". → Đáp (02/12): Viết thường, không in đậm "Non-license", "License", "single_item".
- **Q5 · Khoá `rules.labels.changeSource.python-sync`.** Tên khoá chứa từ cấm nhưng người đọc không bao giờ thấy (phase 11 render ra "Đồng bộ từ file gốc"). Nháp chỉ ghi khoá này ở cột Đối chiếu; khi dựng có cần dùng nó ở cột "Nhãn UI (khoá)" không, hay chép giá trị? Đề xuất: dùng `rules.history.reasonText.autoSync` không được vì chữ khác — giữ như nháp. → Đáp (02/12): Ổn, giữ như nháp.
- **Q6 · Cột "Ai" và dòng mã dưới "Nguồn".** Màn hiện tên hệ thống và một chuỗi mã dài cho lần đồng bộ tự động. Nháp chỉ nói "tên hệ thống", "dòng mã cho lập trình viên", không chép. Đồng ý? → Đáp (02/12): Ổn, giữ như nháp.
- **Q7 · Độ dài.** `rules` ~2.700 âm tiết, vượt mục tiêu 2.200 vì người dùng muốn giải thích chi tiết (8 cách tính giá, 5 giá trị Cover/Inside, 4 bảng). Chỗ cắt được nếu cần: gộp `numMethodsSimple/Size/Peer` thành một câu + link sang **Danh mục quy tắc** (−250), bỏ `shNamesSpelling`/`shOthers` (−180), bỏ bảng "Thay đổi trong lần này" (−90) → còn ~2.180. → Đáp (02/12): Cắt theo đề xuất: gộp numMethodsSimple/Size/Peer thành một câu + link sang phần Danh mục quy tắc (`#catalog`), bỏ shNamesSpelling và shOthers, bỏ bảng "Thay đổi trong lần này".
- **Q8 · Cách đọc "Tự xác định" (Cover/Inside).** Nháp diễn giải điều kiện "tên kết thúc bằng Card, trừ sentiment/pack/bundle" từ code (`lib/checks/description.ts:59-65`). Câu này đúng nhưng hơi kỹ thuật; giữ hay rút còn "app tự xét: thẻ đơn phải có Cover và Inside"? → Đáp (02/12): Rút còn một câu kèm một ví dụ.

Không còn câu nào có "?" ở cột Đối chiếu (Q2 đã bỏ câu thay vì ghi "?").

**Khi nạp vào code (02/12):** link có `?` (bộ lọc) và neo theo dữ liệu (mã quy tắc, mã hồ sơ) đổi thành neo cố định của trang (`#product-types`, `#change-sets`, `#area-<nhóm>`) hoặc bỏ, vì quy tắc sửa được nên neo theo dữ liệu có thể mất; bỏ nhãn ở `colPriceRow`, `numNullPrice`, `numExtraPrice`, `ctlPager`, `stRuleWrong` (chữ đã nhắc lại tên, hoặc khoá ngoài các namespace được dùng), `catAppliesTo` dùng `rules.catalog.appliesTo`; `colConfiguration` bỏ dấu # (luật chữ cấm `#`); `stStale` gộp còn 2 câu; reports `ctlScopeAll` mở đầu "Gồm các collection…" để không lặp tên nhãn.

## Cố ý bỏ
- **Theo Q7 (02/12):** khung Đặt tên, Chính tả, Từ khoá ca biên, Người nhận, Cột Odoo, Mùa vụ, Bubble nhập tay của **Cấu hình chung** không giải thích riêng (chỉ còn `shThresholds`); bảng "Thay đổi trong lần này" (`rules.history.leafColumns.{unit,path,old,new}`, `rules.history.openSet`, `rules.history.noValue`) không giải thích.
- **Nhãn chỉ cho trình đọc màn hình** (không hiện trên màn): `rules.productTypes.groupTabs`, `rules.history.columns.open`, `rules.history.{openLabel,closeLabel,oldValueLabel,newValueLabel}`, `rules.sourceFiles.contentLabel`, `reports.ruleWrong.{region,caption}`, `errors.rules.detailsLabel`.
- **`rules.state.message.{RULES_STALE,RULES_EMPTY}`, `errors.rules.{noticeBody,invalidReason}`, `errors.app.rulesBody`**: câu dài đã có trên băng; hướng dẫn nói ý chính và việc cần làm (Q1).
- **`rules.labels.issueSeverity.info`**: loại thông tin chỉ được đếm, không hiện (`rule-issue-view.ts:38-39`).
- **`rules.labels.productTypeGroup.ungrouped`**: không hồ sơ nào trong nhóm này nên không có nút (dev).
- **Từng tên bảng giá `rules.labels.priceTable.*`, từng mục `rules.labels.sourceFilePurpose.*`, từng trường `odooValues.fields.*`**: nêu vài ví dụ, không liệt kê hết — tên tự giải thích.
- **`rules.history.reasonText.upgrade`, `rules.decision.{withNote,ruleDocument}`**: biến thể của dòng lý do/quyết định đã giải thích chung.
- **Trường hợp quy tắc lưu bởi bản app mới hơn** (`RULE_SCHEMA_TOO_NEW`): hiện chung băng **Quy tắc đang có lỗi…** (`rules-page-state.ts:7,33`), đã có ở `stInvalid`.
- **Ô gợi ý trong ô chọn** (`reports.form.{collectionPlaceholder,collectionSearch,collectionEmpty,seasonPlaceholder,seasonSearch}`): chữ trên ô đã tự nói.
- **Lỗi 404** khi mở link sai: khung chung của app, không riêng màn này.
- **Đường dẫn/tên file Excel và tên file gốc** (vd tên file trong khung **File quy tắc gốc (chỉ xem)**): luật chữ cấm tên file; hướng dẫn chỉ nói "tên file".
