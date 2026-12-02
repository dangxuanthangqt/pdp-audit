# Phase 04 — Bộ nhập từ bản sao Python, `rules:sync`, khởi tạo DB, cổng tương đương

## Context Links
- Đầu vào: 9 bản sao byte của Python, ghim bằng `tests/unit/rules/copied-files-sha256.json`, LF qua `.gitattributes`: `rules/{retail_prices,bundle_prices,naming_rules,description_rules}.yaml`, `config/{settings,recipient_aliases,seasons,collection_children,odoo_columns}.yaml`
- Python sống (CHỈ ĐỌC): `../lovepop-pdp-audit/data/rules/*.yaml`, `../lovepop-pdp-audit/config/*.yaml`
- Phase 02 (mô hình, khảo sát hình dạng, biên dịch), phase 03 (bảng, `applyRuleChangeSet`, nguồn DB/mô hình)
- Test sẵn có: `tests/unit/rules/rule-files-load.test.ts` (sha + so Python sống + `python-parsed-rules.json`)

## Overview
Priority P2 · pending · 15h (ước lượng lại: bộ nhập 18 hình dạng giá + ~20 quyết định chép tay + vân tay/thất bại/chặn ghi đè + 3 CLI + định dạng tệp + cổng). Cần 02 + 03. **Không còn converter ra YAML, không còn 72 file hồ sơ** (quyết định 2026-12-01): bộ nhập đọc bản sao Python → `StandardRuleData` trong bộ nhớ → ghi vào DB thành một bộ thay đổi `python-sync`. Cùng bộ nhập cấp quy tắc cho test/CI không cần DB dựng sẵn.

## Key Insights
- **Một bộ nhập, ba nơi dùng**: `importRulesFromPythonCopies(root) → { data, issues }` (thuần, tất định) dùng cho (1) `rules:sync`, (2) khởi tạo/cập nhật DB khi app khởi động trước cutover, (3) nguồn quy tắc mặc định của Vitest (`createModelRuleSource(import…)`, nhớ theo tiến trình). Một test tích hợp phủ vòng DB.
- **Annotations** `rules-sync/annotations.yaml` (viết tay, vào bộ nhập): nhóm hiển thị, `not_sold` (có `*`), `decisions` theo đường dẫn mục, `default_decision`. Khoá theo tên cấu hình Odoo và gói theo (size, subtype). Annotation trỏ chỗ không có → bộ nhập lỗi kèm cách sửa. Cấu hình mới chưa có nhóm → `ungrouped` + cảnh báo. ~20 quyết định có ngày trong comment Python chép tay vào đây một lần.
- **Giá trống** mặc định `unknown` ("chưa xác nhận"); chỉ annotation đặt `not-sold`.
- **Pattern set từ anchor YAML** (`parseDocument` đọc alias của `naming_rules.yaml`); alias giá `&advent` → chép giá + ghi chú.
- **Trước cutover, DB đi theo bản sao Python** — `ensureRulesCurrent(handle)` (phase 06 nối vào đúng 3 chỗ, xem đó):
  - **Dấu vân tay** `meta.rules_import_fingerprint` = sha256(**9** bản sao (gồm `config/odoo_columns.yaml`, `config/seasons.yaml`, `config/collection_children.yaml`, xem phạm vi thêm) + `rules-sync/annotations.yaml` + hằng `IMPORTER_VERSION` — số tăng bằng tay mỗi khi đổi bộ nhập hoặc schema mô hình). Sửa annotations hay bộ nhập cũng làm DB nhập lại, giữ bất biến "quy tắc chạy == quy tắc đã test" (review CSDL W1). sha thuần của bản sao ghi vào `source_ref`.
  - Bảng rỗng hoặc vân tay khác → bộ nhập → **`validateRuleSet` trước khi ghi** (lỗi chặn → không ghi gì) → `applyRuleChangeSet(source: 'python-sync', actor: 'app-startup')`; vân tay ghi trong **cùng giao dịch** `BEGIN IMMEDIATE`, kể cả khi không có thay đổi (chỉ comment đổi → không có bộ thay đổi nhưng vân tay cập nhật). Bằng nhau → không làm gì.
  - **Thất bại** (bản sao hỏng, kiểm tra chéo chặn, lỗi ghi đĩa…), quyết định controller: toàn bộ trong một try/catch, không làm sập app. Ghi một lần `meta.rules_import_error` = {vân tay, thông điệp, thời điểm}; cùng vân tay thì không thử lại (không thử lại theo từng request; thử lại khi vân tay đổi — bản build mới — hoặc khi lập trình viên chạy `rules:sync`). Bảng rỗng → `RULES_EMPTY`; bảng còn quy tắc cũ → `RULES_STALE`; **cả hai chặn job kiểm tra** (không chạy âm thầm trên quy tắc cũ); quy tắc tốt gần nhất vẫn xem được ở trang Quy tắc.
  - Thông điệp cho Vi (tiếng Việt, không nhắc lệnh): `RULES_STALE`: "Bản cập nhật quy tắc mới không nạp được nên tạm dừng kiểm tra để tránh chấm theo quy tắc cũ. Quy tắc đang dùng vẫn xem được ở trang Quy tắc. Hãy báo lập trình viên (gửi kèm dòng lỗi bên dưới); nếu cần dùng ngay, khôi phục bản sao lưu mới nhất trong `data\backups` theo hướng dẫn." `RULES_EMPTY`: "Chưa có quy tắc trong cơ sở dữ liệu. Hãy báo lập trình viên hoặc khôi phục bản sao lưu mới nhất." Dòng kỹ thuật (EN, kèm `rules:sync` cho lập trình viên) hiện bên dưới, chép được.
  - **Chặn ghi đè** (sửa review phạm vi thêm C1): xét bộ thay đổi mới nhất **bỏ qua các bộ `upgrade`** (app tự tạo khi nâng cấu trúc); nếu `source` của nó ∉ {`python-sync`, `seed`} (ví dụ màn hình sửa về trước phase 09) → không nhập, ghi `rules_import_error`, `RULES_STALE`. Test: (a) bộ `ui` giả → từ chối; (b) `upgrade` → sync bản sao đã đổi → **nhập được** (không kẹt `RULES_STALE`).
  - Sau cutover (phase 09) chỉ còn nhánh "bảng rỗng → khởi tạo từ bản xuất".
- **Cổng tương đương** (trong `npm test` tới cutover):
  1. `data = import(bản sao)`; ghi vào DB tạm (`:memory:`, đủ migration) bằng `applyRuleChangeSet`; đọc lại bằng `createDatabaseRuleSource` → `dataDb`.
  2. Vòng DB: `dataDb` `toStrictEqual` `data` (thứ tự hồ sơ theo slug).
  3. `compile(dataDb)` parse lại bằng schema cũ, `toStrictEqual` loader cũ trên bản sao, chỉ chuẩn hoá 3 chỗ đã chứng minh: thứ tự khoá `retail.configurations`/`naming.configurations`; `packs` nhóm ổn định theo `configuration`; 4 danh sách mô tả so như tập. `trademarks`, `title_edge_cases`, mọi mảng khác, `Map` (thành cặp có thứ tự) so đúng thứ tự.
  4. `loadCheckRules()` hai phía bằng nhau.

## Requirements
- `npm run rules:sync`: đọc 9 file YAML Python (CRLF→LF), ghi đè 9 bản sao, cập nhật 9 hash; bộ nhập (lỗi → mã 1, không ghi DB); `applyRuleChangeSet` vào DB của app (`source: python-sync`, `actor` = biến `PDP_RULES_ACTOR` hoặc tên người dùng hệ điều hành, `reason: "Đồng bộ từ Python"`, `source_ref` = sha); in số đơn vị/lá đổi. Không đổi gì → "No rule changes", không có dòng lịch sử. Thiếu thư mục Python → mã 2.
- `npm run rules:check` (CI + `npm test`): bộ nhập chạy sạch trên bản sao, annotations trỏ được hết.
- **Quy trình đồng bộ** (giữ nguyên, đã quyết): (0) người chép file Vi gửi qua thư mục dùng chung vào `../lovepop-pdp-audit`; (1) `npm run rules:sync`, xem diff bản sao + bảng thay đổi; (2) parity sample đỏ đúng chỗ; (3) `python scripts/python/run-all.py --twice` (venv máy nghiệm thu, chỉ đọc Python, snapshot pristine mới) → `PARITY_PYTHON_DB` mới, `npm test` + `npm run test:parity` xanh, cập nhật archive nightly nếu có remote; (4) một commit gồm bản sao + golden. Chưa làm được (3) thì hoãn.
- Vitest: `tests/helpers/use-imported-rule-source.ts` thêm vào `setupFiles` của **`sharedOptions.test`** (`npm test` dùng `vitest.required.ts`, chỉ trải `sharedOptions`). File setup chỉ đăng ký **nhà máy lười** `setDefaultRuleSourceForTests(() => createModelRuleSource(import…))`, chạy ở lần `loadAllRules()` đầu tiên của mỗi file test (Vitest cô lập module theo file). `ensureRulesCurrent` **không chạy dưới Vitest** ngoài test riêng của nó. Nguồn mô hình của test đặt `shared/collection-children` = rỗng (giữ ngữ nghĩa conftest Python "không đọc danh sách bubble thật"; có hiệu lực khi phase 06 chuyển `bubbles.ts` sang CSDL và bỏ biến môi trường). Test bảo vệ: dưới Vitest gọi `loadAllRules()` không có nguồn đặt sẵn → ném lỗi rõ ràng (không rơi xuống `./data/pdp-audit.db`).

## Architecture
```
../lovepop-pdp-audit (chỉ đọc) ──rules:sync──▶ 9 bản sao (sha ghim)
9 bản sao + rules-sync/annotations.yaml ──importRulesFromPythonCopies──▶ StandardRuleData
   ├─▶ applyRuleChangeSet(DB app, python-sync)   (rules:sync, ensureRulesCurrent lúc khởi động)
   ├─▶ createModelRuleSource → Vitest
   └─▶ cổng: DB :memory: ghi→đọc→compile == loader cũ(bản sao)
```

## Phạm vi thêm 2026-12-01
- **Bảng cột Odoo vào CSDL**: `config/odoo_columns.yaml` (bản sao Python) là một đầu vào của bộ nhập → đơn vị `shared/odoo-columns` (một dòng `rule_shared`, tên `odoo-columns`) (thứ tự cột giữ nguyên; comment cuối dòng của từng cột chép tay một lần vào `note` qua annotations, ví dụ "AUTHORITATIVE license flag"). Vân tay = **9** bản sao + annotations + `IMPORTER_VERSION`. `rules:sync` chép 9 file, **cả 9 đều qua bộ nhập** (không còn file nào đi thẳng).
- **Mùa vụ và bubble nhập tay vào CSDL** (chủ dự án 2026-12-01): `config/seasons.yaml` → `shared/seasons`, `config/collection_children.yaml` → `shared/collection-children` (hai dòng `rule_shared`). Comment có ngày ("confirmed by Vi 2026-11-19", nguồn ảnh chụp Christmas 2026-11-27) chép tay một lần vào `decision`/`note` qua annotations.
- Cổng tương đương thêm: `compile(dataDb).odooColumns` `toStrictEqual` `loadOdooColumns(bản sao)`, `compile(dataDb).seasons` `toStrictEqual` `loadSeasonsConfig(bản sao)`, `compile(dataDb).collectionChildren` `toStrictEqual` `loadCollectionChildren(bản sao)` — **đúng thứ tự khoá** (so bằng `canonical-rule-dump` giữ thứ tự), cùng vòng CSDL ghi→đọc; `python-parsed-rules.json` đã có sẵn hai file này.
- **Thứ tự trong `ensureRulesCurrent`**: (1) `upgradeStoredRules` (phase 03) — dòng mới hơn bản app → dừng, `RULE_SCHEMA_TOO_NEW`, không nhập đè; (2) nhập theo vân tay. Bộ nhập luôn sinh `schema_version` hiện hành.
- Test thêm: sửa một cột trong bản sao `odoo_columns.yaml` tạm → sync tạo đúng 1 thay đổi `columns[field=sku].header`; thêm một từ khoá vào một dịp trong bản sao `seasons.yaml` tạm → đúng 1 thay đổi `occasions[occasion=Christmas].keywords[=stocking]` (mảng chuỗi theo giá trị, phase 03); đổi chỗ hai dịp → đúng 1 thay đổi `occasions` (cả danh sách); DB có dòng v(hiện hành+1) → `ensureRulesCurrent` không ghi gì.

## Định dạng tệp quy tắc chuẩn (xuất/nhập) — chủ dự án 2026-12-01
- **Một định dạng trao đổi duy nhất**: JSON do `npm run rules:export` sinh (cũng là `rules-seed.json` ở phase 09). Mọi lần nhập tệp sau này (plan sau, kể cả cầu nối Excel) phải chuyển về định dạng này trước.
  ```json
  { "format": "pdp-audit-rules", "format_version": 1, "scope": "full", "exported_at": "2026-12-01T10:00:00", "rules_version": 42,
    "units": [ { "unit": "product-types/lovepop-card", "kind": "product-type", "schema_version": 1, "value": { "...": "…, decision từng mục" } },
               { "unit": "shared/seasons", "kind": "seasons", "schema_version": 1, "value": { } } ] }
  ```
  Thứ tự ổn định: hồ sơ theo `slug` (code unit), rồi 8 nhóm `shared` theo thứ tự cố định ở phase 03; trong `value` giữ thứ tự khoá của schema và thứ tự danh sách; JSON thụt 2, `\n` cuối. **`scope`** (review phạm vi thêm W5, có ngay từ `format_version 1`): `full` = tệp là toàn bộ quy tắc (khi nhập, đơn vị vắng trong tệp được xoá); `partial` = chỉ các đơn vị có trong tệp (đơn vị vắng giữ nguyên, không bao giờ xoá). `rules_version` trong tệp chỉ để tham khảo: khi nhập, `expectedVersion` là `rules_version` của **CSDL lúc đọc tệp**; tệp xuất cũ nhập vào sẽ thay nguyên đơn vị (không dò xung đột từng đơn vị — ngoài phạm vi, ghi ở dev-setup; review S5). Không gồm catalog (định nghĩa trong code) và lịch sử (sao lưu CSDL giữ).
- `lib/rules/rule-file/{rule-file-format,write-rule-file,read-rule-file}.ts`: `writeRuleFile(model, { scope, rulesVersion, exportedAt })` (hai giá trị đầu trang **truyền vào**, test và bản khởi tạo truyền giá trị cố định nên bytes ổn định); `readRuleFile(text) → { scope, units, issues }` **không ghi**: kiểm `format`, `format_version` (mới hơn → `RULE_FILE_FORMAT_TOO_NEW`), `scope`; từ chối `unit` trùng, `kind` không khớp tiền tố `unit`, `product-types/<slug>` ≠ slug(`value.configuration`); từng đơn vị đi qua `upgradePayload` (phase 02) rồi zod; `scope: full` phải đủ 8 nhóm `shared`. `npm run rules:export [-- --out <file>]` (`scripts/rules-export-cli.ts`) đọc CSDL bằng nguồn CSDL.
- Quy trình nhập (định nghĩa ở đây, **viết ở plan sau**): đọc → gộp các đơn vị vào mô hình hiện hành → `validateRuleSet` trên **toàn bộ** mô hình đã gộp → `applyRuleChangeSet(source: 'import', expectedVersion = rules_version lúc đọc)`. Plan này không có đường ghi từ tệp ngoài `ensureRulesSeeded` của phase 09.
- Test `rule-file-round-trip.test.ts`: mô hình nhập từ bản sao → `writeRuleFile` → `readRuleFile` → `toStrictEqual` mô hình; xuất hai lần với cùng `exportedAt`/`rulesVersion` → bytes giống nhau; `unit` trùng / `kind` sai / slug sai → lỗi; `scope: full` thiếu một nhóm → lỗi; `format_version` 2 → lỗi chặn; một đơn vị v1 với bước giả v1→v2 → đọc ra v2; tệp chỉ có `shared/thresholds` → đọc được 1 đơn vị.

## Related Code Files
- Tạo: `lib/rules/rule-file/{rule-file-format,write-rule-file,read-rule-file}.ts`, `scripts/rules-export-cli.ts`, `tests/unit/rules/rule-file-round-trip.test.ts`, `lib/rules/import/{read-python-copies,python-to-standard-price,python-to-standard-naming-description,anchor-pattern-sets,apply-annotations,import-rules-from-python-copies}.ts`, `lib/rules/import/ensure-rules-current.ts`, `lib/rules/sources/default-rule-source.ts`; `scripts/rules-sync/{sync-rules-from-python-cli,check-rules-import-cli}.ts`; `rules-sync/annotations.yaml`; `tests/helpers/{use-imported-rule-source,canonical-rule-dump}.ts`; `tests/unit/rules/{standard-equivalence,rules-db-round-trip,rules-import-annotations,rules-sync-cli,rules-sync-never-writes-python,ensure-rules-current}.test.ts`.
- Sửa: `package.json` (3 script: `rules:sync`, `rules:check`, `rules:export`), `vitest.config.ts` (`sharedOptions.test.setupFiles`), `.gitattributes` (`rules-sync/** text eol=lf`, annotations nằm trong vân tay), `tests/unit/rules/rule-files-load.test.ts` (so live sau CRLF→LF).
- Bộ nhập dùng nguyên loader nhận đường dẫn đang có trong `rule-sets.ts`; phase 06 dời chúng sang `lib/rules/legacy/`.

## Implementation Steps
1. Đọc bản sao + loader cũ. 2. Python → mô hình theo bảng khảo sát; gói theo `configuration`; `card_bouquet_bundles` vào `bouquet-and-card-bundle`. 3. Pattern set từ anchor. 4. Annotations + lỗi có hướng dẫn; chép tay ~20 quyết định. 5. `ensureRulesCurrent`. 6. 2 CLI. 7. Nguồn mặc định cho Vitest. 8. Cổng + vòng DB + test. 9. Ghi vào báo cáo: grep xác nhận 3 chuẩn hoá còn đúng.

## Todo List
- [ ] Bộ nhập + anchor + annotations
- [ ] `rules:sync` (ghi DB, bộ thay đổi idempotent), `rules:check`
- [ ] `ensureRulesCurrent`: vân tay, kiểm tra trước khi ghi, thất bại ghi một lần + `RULES_STALE`, chặn ghi đè
- [ ] Nguồn mặc định Vitest
- [ ] Cổng tương đương + vòng DB + chống ghi Python

## Success Criteria
- `npx vitest run --config vitest.required.ts tests/unit/rules/` xanh; `npm test` xanh; `npm run rules:check` mã 0.
- Trên DB tạm: `rules:sync` lần 1 → 1 bộ thay đổi `python-sync`, 72 + 8 = 80 đơn vị; lần 2 → "No rule changes", số dòng `rule_change_sets` không đổi, `rules_version` không đổi.
- Sửa 1 giá trong bản sao tạm → lần sync kế tiếp tạo đúng 1 `rule_changes` với `path` lá.
- Test chống ghi: thư mục Python giả → so hash + mtime mọi file trước/sau sync (chạy được cả Windows/root); thêm `chmod -R a-w` chỉ trên macOS/Linux không phải root.
- `ensure-rules-current.test.ts`: sửa annotations → nhập lại; tăng `IMPORTER_VERSION` → nhập lại; chỉ đổi comment bản sao → không có bộ thay đổi, vân tay cập nhật; bản sao hỏng + bảng có dữ liệu → không ghi, một `rules_import_error`, `RULES_STALE` chặn `enqueue`, gọi lại cùng vân tay không chạy bộ nhập (spy); bộ thay đổi mới nhất `source: 'ui'` (giả) → từ chối ghi đè.
- Đổi tên cấu hình trong annotations sang tên không có → mã 1 với câu hướng dẫn.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Vi sửa Python ra hình dạng mới | M | M | Bộ nhập strict, mở rộng bảng khảo sát + schema trong commit sync |
| Chuẩn hoá trong cổng che khác biệt thật | L | H | Chỉ 3 chuẩn hoá có dẫn chứng; parity phase 06 là lưới cuối |
| Khởi động tự nhập làm đổi quy tắc ngoài ý muốn | L | M | Chỉ khi sha bản sao đổi (tức bản build mới); có dòng lịch sử; tắt ở phase 09 |
| Test vô tình đụng DB thật | L | H | Nguồn mặc định Vitest là nguồn mô hình; test DB dùng `:memory:`/thư mục tạm |

## Rollback
`git revert` commit phase: bỏ bộ nhập, script, annotations. Dữ liệu đã ghi vào bảng quy tắc vô hại (chưa ai đọc trước phase 06); muốn sạch: `npm run db:rollback-rules`.

## Security Considerations
Thư mục Python chỉ đọc (test bằng quyền hệ thống). Không mạng.

## Next Steps
Phase 05 kiểm chéo trên mô hình; phase 06 chuyển runtime sang nguồn DB.

## Ghi chú từ phase 02 (đã làm, 2026-12-01)
- Bộ nhập từ chối: một cấu hình nằm ở hơn một danh sách Cover/Inside; cấu hình mới có slug trùng slug đã có (nêu cả hai).
- `trademarks` → `[{word, form, decision?}]`, `recipients` → `[{recipient, words, decision?}]` (danh sách có khoá, giữ thứ tự).
- Thay `tests/unit/rules/standard-model-from-legacy-files.ts` (bộ chuyển chỉ dùng cho test) bằng bộ nhập thật khi cổng tương đương xanh.
- Slug đã ghim 72 giá trị thật ở `tests/fixtures/rules-standard/real-configuration-slugs.json`.

## Ghi chú từ phase 03 (đã làm, commit 712ade6)
- `applyRuleChangeSet(h, data, {actor, source, reason, sourceRef, expectedVersion?, at?})` ném `RuleChangeSetRefused` (`.code`, `.issues`) hoặc `TypeError`; gọi trong `sqlite.transaction(...).immediate()` của mình thì lồng thành savepoint → vân tay ghi cùng giao dịch được.
- Chạy `upgradeStoredRules` trước. Câu truy vấn "bộ thay đổi mới nhất, bỏ qua nguồn dựng lại được" dùng `REBUILDABLE_RULE_SOURCES` / `isRebuildableRuleSource` ở `lib/rules/history/write-rule-change-set.ts` (không tự liệt kê lại).
- `createModelRuleSource(data, {id?})`: bản sao đóng băng, thứ tự slug, version `'1'`. Rollback đã xoá `rules_import_fingerprint`, `rules_import_error`.
