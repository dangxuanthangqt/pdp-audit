# Phase 09 — Cutover: bỏ đồng bộ Python, CSDL là nguồn duy nhất

## Context Links
- `docs/cutover-checklist.md` (mục "Vi's written confirmation"); plan port `../261130-1751-nextjs-pdp-audit-port/` phase 10
- Phase 03 (bảng, lịch sử), 04 (bộ nhập, `ensureRulesCurrent`, nguồn Vitest, cổng), 05 (`issue-severity.ts`, `RULES_SOURCE_OF_TRUTH`)

## Overview
Priority P2 · xong (chưa commit, worktree `rules-cutover-phase-09`) · 4h (định dạng tệp + `rules:export` + `readRuleFile` đã có từ phase 04). **Chỉ chạy khi** cutover plan port xong: Python đã dừng hẳn, Vi đã ký. Sau phase này CSDL của app là nguồn duy nhất; việc sửa trên màn hình mở ở plan sau (xem "Next plan" trong plan.md). Plan này đóng ở 08; 09 là bước theo sau.

## Key Insights
- Cần một **bản khởi tạo** cho cài mới/DB rỗng và cho test khi bản sao Python không còn: `rules/rules-seed.json` = xuất mô hình từ CSDL tại thời điểm cutover bằng `npm run rules:export` có sẵn từ phase 04 (định dạng chuẩn, JSON thứ tự ổn định, có `decision` từng mục). Chỉ dùng khi bảng quy tắc **rỗng**; không bao giờ ghi đè CSDL đã có quy tắc. Máy mới sau cutover nên **khôi phục backup DB mới nhất** (có quy tắc + lịch sử); bản khởi tạo chỉ là mặc định gốc. `rules:export` cũng dùng được để đọc/sao lưu tay.
- Kiểm tra độc lập về đọc số (review lần 2 W-11) giữ lại: `python-parsed-rules.json` (dump ruamel tĩnh của bản sao cuối, sinh lại bằng `tests/unit/rules/dump-python-parsed-rules.py` ở lần sync cuối, rồi xoá script) so với `compile(bản khởi tạo)` qua `canonical-rule-dump`. Không cần golden biên dịch riêng.
- Từ đây đổi quy tắc (trước khi có màn hình) = lập trình viên ghi bộ thay đổi qua `applyRuleChangeSet` (`source: 'ui'` để dành cho màn hình; dùng lý do + `actor` rõ ràng) — chi tiết thuộc plan sau.

## Requirements / Implementation Steps
1. Điều kiện vào: mục xác nhận của Vi có ngày; Python đã dừng; quy trình đồng bộ lần cuối (sync → golden) xanh; `npm test` xanh (gồm cổng tương đương). Ghi sha cuối của bản sao vào commit message.
2. `npm run rules:export -- --out rules/rules-seed.json` với `scope: full` và đầu trang cố định (`exportedAt`, `rulesVersion` ghi lại trong commit); test: `writeRuleFile(import(bản sao), cùng đầu trang)` == `rules-seed.json` (review phạm vi thêm W5) (một lần, ngay trước khi xoá bản sao) và `readRuleFile(rules-seed.json)` → mô hình hợp lệ, 72 hồ sơ + 8 nhóm `shared`.
3. `ensureRulesCurrent` → `ensureRulesSeeded`: bảng rỗng → nhập `rules-seed.json` (bộ thay đổi `source: seed`); còn lại không làm gì. Nguồn mặc định Vitest → nguồn mô hình từ `rules-seed.json`.
4. `RULES_SOURCE_OF_TRUTH = 'app'` → **4** cảnh báo thành lỗi chặn: `PACK_KEY_OVERLAP`, `CARD_BOUQUET_DUPLICATE`, `SKIP_LIST_MISMATCH`, `ODOO_COLUMN_DUPLICATE_HEADER` (khớp bảng phase 05); `RULE_WITHOUT_DECISION` cảnh báo cho mục có `decided_on` ≥ ngày cutover.
5. Xoá: **9** bản sao (`rules/{retail_prices,bundle_prices,naming_rules,description_rules}.yaml`, `config/{settings,recipient_aliases,odoo_columns,seasons,collection_children}.yaml`; thư mục `config/` trống thì xoá), `rules-sync/annotations.yaml`, `lib/rules/import/**` (trừ phần đọc bản khởi tạo), `lib/rules/legacy/**`, `scripts/rules-sync/**`, test `standard-equivalence`, `rules-sync-*`, `rules-import-annotations`, `ensure-rules-current` (thay bằng test khởi tạo), phần sha/live của cả 9 file trong `rule-files-load.test.ts` (chỉ còn ghim sha `docs/business-rules`), `tests/unit/rules/bad-rules/retail_prices.yaml`, script `rules:sync|check`, khối "Nguồn Python" ở `/rules/history`. Xoá luôn `tests/unit/rules/dump-python-parsed-rules.py` (chủ dự án 2026-12-01: sau cutover không giữ file `.py`). **Giữ**: `python-parsed-rules.json` (dữ liệu kiểm tra cố định), `canonical-rule-dump.ts`, vòng DB (`rules-db-round-trip` đổi sang bản khởi tạo).
5b. `db:rollback-rules` sau cutover: CSDL là bản duy nhất của quy tắc + lịch sử, nên script **từ chối** khi `RULES_SOURCE_OF_TRUTH = 'app'` trừ khi có `--force` **và** đã có bản `npm run rules:export` mới hơn lần đổi cuối (script kiểm). Xoá hẳn script khi plan sau có cơ chế hoàn tác riêng.
5c. `ensureRulesCurrent` → `ensureRulesSeeded` giữ cách xử lý thất bại một lần theo vân tay (vân tay = sha `rules-seed.json` + `IMPORTER_VERSION`) và chỉ chạy khi bảng rỗng.
5d. Câu `OdooColumnError` đổi (`lib/sources/odoo-parse.ts:30`) → sửa kỳ vọng ở `tests/unit/sources-extra/odoo-loader-edge-cases.test.ts:57` và `tests/e2e/odoo-upload.spec.ts:39`, ghi deviation. `lib/scan/read-manual-children-file.ts` (đường dẫn của test port `applyManualChildren`) **giữ** vì không thuộc đồ đồng bộ.
5e. `rules-seed.json` ghi `schema_version` từng đơn vị (khởi tạo từ bản cũ hơn cũng đi qua `upgradePayload`) và gồm đủ 8 nhóm `shared` (cả `odoo-columns`, `seasons`, `collection-children`); câu `OdooColumnError` đổi từ "Check config/odoo_columns.yaml" sang nhắc trang Quy tắc (ghi deviation); `tests/e2e/support/odoo-export-files.ts` đọc cột từ bản khởi tạo.
6. Docs: spec 06 phần "hiện tại (tới cutover)" thành một dòng lịch sử; dev-setup bỏ quy trình đồng bộ, thêm `rules:export` + khôi phục backup cho máy mới; cutover-checklist đánh dấu.

## Todo List
- [x] Điều kiện vào + đồng bộ cuối + cổng xanh
- [x] `rules:export` + `rules-seed.json` + khởi tạo từ bản này
- [x] Nâng mức lỗi, xoá đồ đồng bộ
- [x] Docs

## Success Criteria
- `npm run typecheck && npm run lint && npm test` xanh; `npm run check:port-map` 249/249; `PARITY_PYTHON_DB=<pristine> npm run test:parity` 1651/1651; `npm run test:e2e` xanh (DB E2E khởi tạo từ bản khởi tạo).
- DB đang dùng của Vi sau khi cập nhật bản build: số dòng quy tắc + lịch sử không đổi (không bị khởi tạo lại).
- `grep -rn "lovepop-pdp-audit" lib/rules scripts rules` không còn tham chiếu đồng bộ (migrate/compare/parity đọc DB Python là bình thường).
- Thư mục Python không bị ghi trong cả quá trình.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Vi sửa Python sau sync cuối | L | M | Python đã dừng là điều kiện vào; so sha bản sống ngay trước commit |
| Bản khởi tạo ghi đè quy tắc đã sửa | L | H | Chỉ khi bảng rỗng; test với DB có quy tắc |
| Sau 09 không còn lưới so Python | – | M | Kiểm tra `python-parsed-rules.json` + parity; mọi đổi quy tắc có lịch sử |
| Phải quay về Python sau khi đã đổi quy tắc trong app | L | M | Cutover-checklist: chép tay thay đổi sang Python (đọc từ `/rules/history`) |

## Rollback
`git revert` commit này: khôi phục bản sao (tại lần sync cuối = Python lúc dừng), bộ nhập, cổng. CSDL không bị đụng bởi revert; quy tắc trong CSDL vẫn là bản mới nhất.

## Security Considerations
Một người dùng, cục bộ. `rules-seed.json` không chứa bí mật (giá và mẫu tên công khai trên site).

## Next Steps
Plan sau cutover: màn hình sửa + nhập, xem trước tác động, hoàn tác, Excel.

## Ghi chú từ phase 03 (đã làm)
- Nối tuỳ chọn `afterCutover` của `rollbackRulesMigration` (`lib/rules/history/rollback-rules-migration.ts`) vào script `db:rollback-rules` qua `RULES_SOURCE_OF_TRUTH` (bước 5b).
- Từ review phase 05: cảnh báo `RULE_WITHOUT_DECISION` cho mục đổi sau cutover **không** tự có khi lật `RULES_SOURCE_OF_TRUTH` — cần đọc lịch sử (`rule_changes.at` ≥ ngày cutover, mục không có `decision`). Làm ở bước 4.

## Thêm 02/12 (người dùng chốt, từ review phase 01 plan 261202-0025)
- Danh sách loại bỏ qua (`SKIP_CONFIGURATIONS`, hằng trong code) được **suy ra từ các hồ sơ có `audited: false` trong CSDL** khi CSDL thành nguồn duy nhất; bỏ hằng số cứng. Khi đó `SKIP_LIST_MISMATCH` không còn xảy ra (hoặc bỏ hẳn kiểm tra này). Lý do: sau cutover Vi phải tự thêm loại không kiểm, bật/tắt audited, xoá loại đang bỏ qua (plan 261202-0025 phase 05/07).
- Test: ba thao tác trên qua `prepareRuleChange` cho `canApply=true` (test hiện có trong `tests/unit/rules-edit/` đang ghi `canApply=false` kèm TODO — phase này lật lại). Parity trước cutover không đổi (hằng = danh sách audited:false của bản sao hiện tại; kiểm bằng test).

## Kết quả (2026-12-02)
- **Điều kiện vào:** chủ dự án tự quyết cutover 2026-12-02; bỏ điều kiện "Vi ký / xác nhận bằng chữ / nhật ký chạy song song". Giữ phần kỹ thuật: sha256 của 9 file quy tắc Python đang có trong `lovepop-pdp-audit` (chỉ đọc) khớp đúng 9 bản sao (giá trị cũ trong `copied-files-sha256.json`: retail `193217f2…`, bundle `843314ba…`, naming `d5698fb1…`, description `8e467d66…`, settings `eddee3c9…`, recipient_aliases `e015915f…`, odoo_columns `16f97cf0…`, seasons `82ed1f76…`, collection_children `502f0838…`); `npm test` xanh trước khi làm (263 file, 4583 test).
- **Bản khởi tạo:** `rules/rules-seed.json` = `npm run rules:export -- --out rules/rules-seed.json --exported-at 2026-12-02T00:00:00` trên CSDL tạm vừa nhập từ bản sao (`rules_version` 1, 72 hồ sơ + 8 nhóm `shared`), sha256 `5baaaf77800bf1c63721ead4877eeec9420095bc135d49d71fbf127c398f6504`. Đã kiểm một lần trước khi xoá bản sao: `writeRuleFile(import(bản sao), cùng đầu trang)` trùng từng byte với file.
- **Khởi tạo:** `ensureRulesCurrent` → `ensureRulesSeeded` (`lib/rules/import/{ensure-rules-seeded,seed-into-database,rules-seed}.ts`): chỉ khi bảng rỗng, một bộ thay đổi `seed`; thất bại ghi một lần theo vân tay (sha bản khởi tạo + `IMPORTER_VERSION`). Nguồn mặc định Vitest và `realModel()` đọc bản khởi tạo.
- **Mức lỗi:** `RULES_SOURCE_OF_TRUTH = 'app'`, `RULES_CUTOVER_DATE = '2026-12-02'`; 3 cảnh báo thành lỗi chặn (`PACK_KEY_OVERLAP`, `CARD_BOUQUET_DUPLICATE`, `ODOO_COLUMN_DUPLICATE_HEADER`). `SKIP_LIST_MISMATCH` bỏ hẳn: danh sách bỏ qua suy ra từ hồ sơ `audited: false` (`lib/rules/skip-configurations.ts`, bỏ hằng trong `lib/domain/skip-configurations.ts`); với bản khởi tạo đúng 6 cấu hình cũ (test). `RULE_WITHOUT_DECISION` là cảnh báo cho mục đổi trong app từ ngày cutover (đọc lịch sử, bỏ qua nguồn seed/python-sync/upgrade).
- **Xoá:** 9 bản sao + thư mục `config/`, `rules-sync/`, phần nhập từ Python trong `lib/rules/import/`, `lib/rules/legacy/`, `scripts/rules-sync/` (`parse-cli-flags.ts` chuyển lên `scripts/`), script `rules:sync|check`, test tương đương/sync/annotations/ensure-rules-current, `bad-rules/retail_prices.yaml`, `dump-python-parsed-rules.py`, khối "File quy tắc gốc" ở `/rules/history` và `?name=` của `/api/rules`. Giữ `python-parsed-rules.json` (giờ so với bản khởi tạo đã biên dịch), `canonical-rule-dump.ts`, vòng CSDL (đổi sang bản khởi tạo).
- **5b:** `db:rollback-rules` sau cutover từ chối trừ khi có `--force` và `--export <file>` là bản `rules:export` đúng `rules_version` hiện tại.
- **5d/5e (deviation 17 trong `docs/decisions/python-deviations.md`):** câu `OdooColumnError` nay chỉ tới trang Quy tắc (Cấu hình chung) thay cho `config/odoo_columns.yaml`; sửa kỳ vọng unit + E2E; `tests/e2e/support/odoo-export-files.ts` đọc cột từ bản khởi tạo.
- **Docs:** spec 06 (mục 6.1 thành một dòng lịch sử, 6.2 là hiện tại, mục 8 còn 3 lỗi chặn), `dev-setup.md` (bỏ quy trình đồng bộ, thêm bản khởi tạo + khôi phục backup cho máy mới), `cutover-checklist.md` ghi "decided by the maintainer 2026-12-02".
- **Cổng:** typecheck, lint, `npm test`, build, `check:port-map` 249/249, parity 1651/1651 (bản chép CSDL golden, chỉ đọc). E2E chưa chạy (bên khác đang dùng Playwright): cần chạy `rules-browser`, `odoo-upload`, `accessibility` và global setup (`rules-imported-at-start`).

### Sửa theo review (APPROVE, 0 critical)
- [x] W1: thêm 2 test vào `ensure-rules-seeded.test.ts`: hai handle trên một file → chỉ một bộ thay đổi; trigger chặn lần chèn hồ sơ thứ 40 → `failed`, 4 bảng quy tắc rỗng, không có `rules_version` (một giao dịch; test này đỏ khi ghi vân tay ra ngoài giao dịch).
- [x] W2: `SQLITE_FULL`, `SQLITE_IOERR*`, `SQLITE_CANTOPEN` là lỗi tạm (thử lại, không ghi thành thất bại); có test.
- [x] W3: `RULES_STALE` đổi lời (vi/en ở `messages/*/rules.json`, `messages/*/rule-issues.json`, câu trong `rules-import-status.ts`): quy tắc đang lưu không dùng được với bản app này; dòng kỹ thuật `Stored rules cannot be upgraded: …`.
- [x] W4: lý do N6 khi nhãn người nhận Odoo chưa có: chỉ tới danh sách người nhận ở trang Quy tắc (Cấu hình chung); thêm test, spec 03, deviation 17 (dữ liệu golden không có dòng nào như vậy, parity không đổi).
- [x] Thấp: `db:rollback-rules` báo rõ lần khởi động sau nạp lại từ `rules/rules-seed.json` (khôi phục backup để giữ thay đổi sau đó) và phân biệt "không phải tệp rules:export hợp lệ" với "không có tệp xuất"; câu từ chối nhắc "the seed"; sửa chú thích E2E (`rules-imported-at-start.ts`, `global-setup.ts`); spec 01 (đang được git theo dõi): các file YAML đã gỡ, câu `OdooColumnError` mới.

