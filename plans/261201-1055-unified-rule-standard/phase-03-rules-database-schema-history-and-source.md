# Phase 03 — Bảng quy tắc trong DB, lịch sử thay đổi, nguồn DB

## Context Links
- DB: `lib/db/schema/*.ts` (Drizzle, danh sách tường minh trong `drizzle.config.ts`), `lib/db/migrations/0000_init.sql` + `meta/_journal.json`, `lib/db/migrate.ts` (forward-only, backup `VACUUM INTO` trước khi migrate DB có dữ liệu, `IncompatibleSchemaError` khi số migration đã áp > số migration của bản build), `lib/db/client.ts` (`openDatabase`, `getDbHandle`), `lib/migrate/backup.ts`
- Test migration hiện có: `tests/unit/db/{migrate-compat,migrate-backup,client-pragmas}.test.ts`, `tests/unit/packaging-extra/migrate-failure-and-race.test.ts`
- Phase 02: mô hình `StandardRuleData` (hồ sơ + shared), `decision`, `parseProductType`/`parseSharedUnit`

## Overview
Priority P2 · pending · 13h (ước lượng lại sau review phạm vi thêm: 5 bảng, diff có khoá + thứ tự + thoát ký tự, nâng cấp trên dòng và trong bộ nhớ, script gỡ, pre-flight). Cần 02; song song với 01. **An toàn bắt buộc chạy đủ** (migration/schema/ghi dữ liệu). Quyết định 2026-12-01: DB SQLite của app là nơi lưu quy tắc ngay trong plan này. Phase này thêm 5 bảng, lớp ghi theo "bộ thay đổi" có lịch sử, nguồn đọc `RuleSource` từ DB và cách gỡ migration. Chưa nối runtime.

## Key Insights
- **Bảng nhỏ, bám mô hình**: mỗi đơn vị sửa được = một dòng; phần lồng nhau (giá, gói, mẫu tên) giữ dạng JSON trong cột, zod của phase 02 kiểm khi đọc. Lý do: mô hình đã có schema chặt; tách 10+ bảng con (variants, packs, by_pack_size, title variants…) chỉ thêm join và mã ánh xạ mà màn hình sửa sau này vẫn làm việc theo đơn vị + đường dẫn trường. Tiền lệ: `odoo_products.data` đã là JSON.
- **Lịch sử theo bộ thay đổi**: một lần đồng bộ/khởi tạo (sau này: một lần bấm Lưu) = một `rule_change_sets` (ai, khi nào, nguồn, lý do) + nhiều `rule_changes` (đơn vị, đường dẫn trường, giá trị cũ, giá trị mới). Không đổi gì → không tạo bộ thay đổi.
- **Phiên bản quy tắc** `meta.rules_version` (số nguyên) tăng trong CÙNG giao dịch với bộ thay đổi → web và worker biết khi nào phải nạp lại (phase 06).
- Migration chỉ **thêm bảng**, không đụng bảng cũ, không có dữ liệu → idempotent nhờ journal của Drizzle; DB có dữ liệu được backup tự động trước khi áp (`backupBeforeMigrate`).
- Gỡ: Drizzle chỉ tiến. Bản build cũ gặp DB đã áp 0001 sẽ báo `IncompatibleSchemaError` → cần script gỡ có kiểm thử (dưới).

## Requirements
Schema `lib/db/schema/rules.ts` (thêm vào `drizzle.config.ts`), migration `0001_rules_tables.sql` sinh bằng `npm run db:generate`:

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `rule_product_types` | `configuration` PK (giá trị Odoo), `slug` UNIQUE, `grp`, `audited` (bool), `price_json`, `name_json`, `description_json`, `notes_json`, `decision_json`, `updated_at` | 72 dòng; `slug` suy từ `configuration` (phase 02) |
| `rule_shared` | `name` PK, `value_json`, `decision_json`, `schema_version`, `updated_at` | **8 dòng, đủ danh sách**: `thresholds`, `title-keywords`, `naming`, `spelling`, `recipients`, `odoo-columns` (bảng cột Odoo nằm ở đây, không có bảng riêng), `seasons`, `collection-children`; `decision` của từng mục nằm trong `value_json` |
| `rule_change_sets` | `id` PK tự tăng, `at`, `actor`, `source`, `reason`, `source_ref` (sha bản sao Python, …) | `source` kiểm bằng enum zod trong code (`python-sync`, `seed`, `upgrade`; plan sau thêm `ui`, `import`, `undo` không cần migration dựng lại bảng), **không** CHECK trong SQL |
| `rule_changes` | `id` PK, `change_set_id` FK, `unit` (`product-types/<slug>`, `shared/<tên>`), `path` (`price.prices.non_license`, `''` = cả đơn vị), `old_json` (NULL = thêm), `new_json` (NULL = xoá) | chỉ ghi lá đã đổi |

- Ghi chú của Vi cho quy tắc catalog (`rule_catalog_notes`) **chuyển sang plan sau** (quyết định controller): plan này không có gì ghi bảng đó.
- Cột JSON khai báo `text` thường, **không** `text({ mode: 'json' })` (review CSDL S1: Drizzle parse trong SELECT, một dòng hỏng làm hỏng cả lần đọc); nguồn DB tự `JSON.parse` trong try/catch theo từng dòng.
- `lib/rules/sources/rule-source.ts`: `interface RuleSource { kind: 'database' | 'model'; id: string; signature(): string; load(): { data: StandardRuleData | null; version: string; issues: RuleIssue[]; origins } }` (`id` = định danh nguồn cho khoá cache; `version` = phiên bản đọc **trong cùng giao dịch đọc**) — đồng bộ (better-sqlite3 đồng bộ). Catalog (định nghĩa trong repo, phase 01) được ghép ở `loadAllRules`, không nằm trong nguồn.
- `createDatabaseRuleSource(handle)`: đọc 3 bảng quy tắc trong **một giao dịch đọc** (ảnh chụp nhất quán); `signature()` = `meta.rules_version`; `load()` trả `version` đọc trong giao dịch; JSON hỏng / sai schema → issue chặn có `unit` + `path`; **dòng có `schema_version` cũ hơn được nâng trong bộ nhớ** bằng `upgradePayload` trước khi parse (thuần, rẻ), nên web, `rules:export`, `rules:sync` không bao giờ thấy payload cũ dù worker chưa kịp chạy `upgradeStoredRules` (review phạm vi thêm W13); `RULE_SCHEMA_TOO_NEW` → chặn; bảng rỗng → issue chặn `RULES_EMPTY` (câu cho Vi, theo phase 04: liên hệ lập trình viên hoặc khôi phục bản sao lưu; câu cho lập trình viên thêm `rules:sync`).
- `createModelRuleSource(data)`: nguồn trong bộ nhớ (test, và cổng tương đương).
- `lib/rules/history/apply-rule-change-set.ts`: `applyRuleChangeSet(handle, nextData, {actor, source, reason, sourceRef, expectedVersion?})` **từ chối nếu còn dòng nào có `schema_version` cũ hơn** (phải chạy `upgradeStoredRules` trước; tránh diff giả "xoá + thêm" do đổi tên trường được ghi thành `python-sync`) và → {changeSetId | null, changes}` (`expectedVersion` khác `rules_version` hiện tại → từ chối, chống ghi đè thay đổi của người khác — nền cho màn hình sửa): so `nextData` với DB theo từng đơn vị → lá đổi; không đổi → `null`, không ghi; có đổi → `BEGIN IMMEDIATE`, ghi dòng đơn vị, `rule_change_sets`, `rule_changes`, `rules_version + 1`, commit. Thứ tự hồ sơ khi đọc = `slug` theo code unit.
- `lib/rules/history/rule-value-diff.ts`: so sâu hai giá trị JSON → `[{path, old, new}]`. **Mảng có khoá tự nhiên** dùng khoá trong đường dẫn (review CSDL W10; đường dẫn được lưu vĩnh viễn nên phải chốt ngay): `packs[size=3,subtype=light_up]`, `by_pack_size[size=12]`, `fixed_by_pack_size[size=5]`, `manual_prices[license=non_license,price=26]`, `title_variants[keyword=Gilded Gold]`, `card_bouquet_bundles[card=lovepop,bouquet=luxe]`, `title_edge_cases[keyword=OK Go]`, `columns[field=sku]`, `occasions[occasion=Christmas]`, `parents[parent=pop-up-christmas-cards]`, `children[handle=…]`; chỉ mảng không khoá (danh sách mẫu tên, whitelist) dùng chỉ số. Bảng khoá theo đường dẫn nằm trong file này.
  - **Ngữ pháp đường dẫn** (lưu vĩnh viễn; review phạm vi thêm W4): đoạn nối bằng `.`; mảng có khoá `ten[k=v]` hoặc `ten[k1=v1,k2=v2]`; **mảng chuỗi theo giá trị** `keywords[=christmas]` (áp cho `keywords`, `exclude_keywords`, `excluded`, `google`, `hebcal`, `nager_sg`, `patterns`, hai whitelist, `capitalization_whitelist`, `language_prefixes`, danh sách từ của người nhận). Trong `[...]` thoát `\` → `\\`, `]` → `\]`, `,` → `\,`, `=` → `\=`; `.` `/` `’` trong ngoặc giữ nguyên (bộ đọc theo dõi ngoặc). `formatRulePath`/`parseRulePath` là cặp duy nhất được phép dựng/tách đường dẫn; test vòng với `St. Patrick’s Day`, `Divorce/Breakup`, `Bar/Bat Mitzvah`, `{n}-Pack`, `a]b,c=d\e`.
  - **Thứ tự là ngữ nghĩa** (quyết định controller): thứ tự dịp quyết định kết quả mùa vụ (`season-golden-parity.test.ts:27`), thứ tự bubble là `position` (`bubbles.ts:35`), thứ tự gói ảnh hưởng chọn gói. Khi chuỗi khoá của một danh sách khác thứ tự (kể cả chỉ đảo chỗ), ghi **một** thay đổi cho cả danh sách: `path` = đường dẫn danh sách (`occasions`), `old_json`/`new_json` = cả danh sách cũ/mới; không ghi thêm lá bên trong danh sách đó. Danh sách chuỗi có giá trị trùng (dữ liệu thật hiện không có — đã kiểm) cũng ghi cả danh sách.
  - Test: đổi chỗ hai dịp → đúng 1 thay đổi `occasions`, dòng được ghi, `rules_version + 1`; thêm một từ vào giữa whitelist → đúng 1 thay đổi `…[=từ]`.
- `scripts/db-rollback-rules-migration.ts` (`npm run db:rollback-rules`), mở bằng `openDatabase(file, { migrate: false })`, không gọi `ensureRulesCurrent`:
  1. từ chối nếu worker giữ khoá (`worker-lock.ts`) **hoặc** web đang chạy (thăm `/api/health` như `isHealthy` của `start.ts`);
  2. từ chối (trừ `--force`) nếu có bộ thay đổi `source` ∉ {`python-sync`, `seed`, `upgrade`} (bộ `upgrade` do app tự tạo, không phải sửa tay — review phạm vi thêm C1) hoặc sau cutover (`RULES_SOURCE_OF_TRUTH = 'app'`) — khi đó quy tắc chỉ còn trong CSDL;
  3. backup `pre-rules-rollback-*` (`backupDatabase`);
  4. một giao dịch: `DROP TABLE rule_changes` rồi `rule_change_sets`, `rule_product_types`, `rule_shared`, `odoo_known_values` (khoá ngoại bật ở `pragmas.ts:36`); xoá đúng các key meta `rules_version`, `rules_import_fingerprint`, `rules_import_error`, `odoo_values_baseline_at`, `odoo_values_for` (liệt kê, không dùng `LIKE 'rules_%'` vì `_` là ký tự đại diện); xoá dòng `__drizzle_migrations` có `created_at = readMigrationFiles()[1].folderMillis` và đúng hash.
  Áp lại sau đó: 0001 tạo bảng rỗng, khởi động nhập lại; lịch sử cũ mất (nói rõ trong dev-setup).
- **Kiểm tra trước (pre-flight) trên DB thật**: `npm run db:check-migrations -- --db <file>` (`scripts/check-db-migrations.ts`), **chỉ đọc** (mở `readonly`), so `__drizzle_migrations` với journal của bản build: in "OK: applied 0000 matches, 0001 will apply" hoặc "MISMATCH: …" (mã 1). Lập trình viên chạy trên bản chép DB dev và bản chép DB chạy song song của Vi (lấy qua thư mục dùng chung), trước khi phát hành phase 03. **Nếu lệch** (DB tạo trước một lần sửa tại chỗ `0000_init` hồi tiền phát hành): không phát hành cho máy đó; giữ backup; tạo DB mới bằng bản build hiện tại (`npm run db:migrate` vào file mới) rồi `npm run db:migrate-python -- --from <audit.db của Vi> --to <file mới>` (Python vẫn là công cụ chính trong lúc chạy song song, dữ liệu app là dữ liệu thử theo cutover-checklist); nếu có dữ liệu app phải giữ → dừng, lập trình viên chuyển tay và ghi vào `docs/parallel-run-log.md`.

## Architecture
```
StandardRuleData (02) ──applyRuleChangeSet──▶ rule_product_types / rule_shared (+ rule_change_sets, rule_changes, meta.rules_version) 
rule_* tables ──createDatabaseRuleSource(handle).load()──▶ StandardRuleData + issues      (runtime, phase 06)
StandardRuleData ──createModelRuleSource──▶ (test / cổng tương đương)
```

## Phạm vi thêm 2026-12-01
**A. Phiên bản cấu trúc trong CSDL.**
- Cột `schema_version` (integer NOT NULL) ở `rule_product_types` và `rule_shared`; `rule_changes` có `old_schema_version`, `new_schema_version` (NULL khi không có giá trị tương ứng).
- **Lịch sử không bị viết lại**: mỗi dòng thay đổi lưu phiên bản của chính payload cũ/mới. Lý do: lịch sử là bản ghi kiểm toán; nâng cấp tại chỗ sẽ làm "giá trị cũ" không còn là thứ thật sự đã lưu. Trang lịch sử hiển thị JSON như đã lưu kèm nhãn phiên bản; plan sau (hoàn tác) phải đưa payload cũ qua cùng `upgradePayload` trước khi áp.
- `upgradeStoredRules(handle, steps)` (`lib/rules/schema-upgrades/upgrade-stored-rules.ts`): đọc mọi dòng có `schema_version` < hiện hành, nâng bằng `upgradePayload`, rồi trong **một giao dịch** `BEGIN IMMEDIATE` ghi lại các dòng + một bộ thay đổi `source: 'upgrade'` (diff lá như mọi bộ khác, kèm hai cột phiên bản) + `rules_version + 1`. Có dòng nào lỗi → không ghi gì, issue chặn. Không có dòng cũ → không làm gì (idempotent). Dòng mới hơn → không đụng, `RULE_SCHEMA_TOO_NEW` chặn ("CSDL do bản app mới hơn tạo; hãy cập nhật app"). `source` thêm giá trị `upgrade` (enum trong code).
- Nguồn CSDL kiểm phiên bản **trước** khi parse zod từng dòng.
- Test: dòng v1 + bước giả → sau `upgradeStoredRules` là v2, một bộ `upgrade`, lịch sử giữ payload v1 với `old_schema_version = 1`; chạy lại → không có bộ mới; dòng v3 → không ghi, issue chặn; lỗi ở dòng thứ hai → dòng thứ nhất cũng không đổi.

**B. Giá trị Odoo đã biết** (dùng ở phase 07): bảng `odoo_known_values` trong cùng migration 0001: `field`, `value` (PK đôi), `status` (`new` | `acknowledged`, enum trong code), `first_seen_at`, `last_seen_at`, `first_seen_source`, `last_seen_source` (tên + ngày file Odoo, vì `loadOdoo` không có id lần nhập — `odoo-sources.ts:114-117`), `product_count`, `acknowledged_at`, `acknowledged_by`, `ack_source` (`baseline` | `developer`; plan sau thêm `ui`). Ghi bằng `INSERT … ON CONFLICT(field, value) DO UPDATE SET last_seen_at, last_seen_source, product_count` — **không** đụng `status` và cột xác nhận (CLI xác nhận là tiến trình khác). Không thuộc quy tắc chấm nên không vào `rule_changes`. Meta: `odoo_values_baseline_at`, `odoo_values_for`.

## Related Code Files
- Sửa thêm: `lib/db/schema/index.ts`.
- Tạo: `lib/rules/history/rule-path.ts` (`formatRulePath`/`parseRulePath` + test `rule-path.test.ts`), `scripts/check-db-migrations.ts`, `lib/db/schema/{rules,odoo-known-values}.ts`, `lib/rules/schema-upgrades/upgrade-stored-rules.ts` (+ test `upgrade-stored-rules.test.ts`), `lib/db/migrations/0001_rules_tables.sql` (+ snapshot/journal do drizzle-kit sinh), `lib/rules/sources/{rule-source,database-rule-source,model-rule-source}.ts`, `lib/rules/history/{apply-rule-change-set,rule-value-diff,rule-rows-mapping}.ts`, `scripts/db-rollback-rules-migration.ts`; test `tests/unit/db/rules-migration.test.ts`, `tests/unit/rules/{database-rule-source,apply-rule-change-set,rule-value-diff}.test.ts`.
- Sửa: `drizzle.config.ts`, `lib/db/schema/index.ts`, `package.json` (`db:rollback-rules`, `db:check-migrations`), `tests/unit/db/client-pragmas.test.ts` (`EXPECTED_TABLES` + 5 bảng, danh sách index nếu thêm).

## Implementation Steps
1. Schema + `db:generate`; đọc SQL sinh ra (chỉ `CREATE TABLE`/`CREATE INDEX`, CHECK nguồn). 2. Mapping dòng ↔ đơn vị. 3. Nguồn DB + nguồn mô hình. 4. Diff + ghi bộ thay đổi. 5. Script gỡ. 6. Test.

## Todo List
- [ ] Schema + migration 0001 (chỉ thêm bảng)
- [ ] Nguồn DB, nguồn mô hình
- [ ] Ghi bộ thay đổi + lịch sử + `rules_version`
- [ ] Script gỡ + test
- [ ] Test migration trên DB cũ có dữ liệu
- [ ] Đường dẫn khoá tự nhiên trong diff + `expectedVersion`
- [ ] `db:check-migrations` + bước tay trên bản chép DB thật

## Success Criteria
- `npm run typecheck && npm run lint`; `npx vitest run --config vitest.required.ts tests/unit/db tests/unit/rules/database-rule-source tests/unit/rules/apply-rule-change-set tests/unit/rules/rule-value-diff tests/unit/rules/rule-path tests/unit/rules/upgrade-stored-rules` xanh; `npm test` xanh (toàn bộ, vì đụng migration).
- Test migration: DB tạo bằng 0000 có dữ liệu → mở bằng bản mới → có backup `pre-migrate-*`, 5 bảng mới rỗng, bảng cũ y nguyên (đếm dòng + checksum); mở lần 2 không làm gì; hai tiến trình mở cùng lúc (test race sẵn có) vẫn xanh.
- Test nâng cấp trong bộ nhớ: dòng v1 (bước giả v1→v2) đọc qua nguồn CSDL → ra v2, DB không đổi; `applyRuleChangeSet` khi còn dòng v1 → từ chối.
- Test `odoo_known_values`: upsert không đổi `status`/cột xác nhận của dòng đã `acknowledged`; `db:migrate-python` (kể cả `--force`) giữ nguyên bảng này (không có trong `migration-tables.ts`); `db:rollback-rules` xoá bảng + 2 khoá meta (review phạm vi thêm S4).
- Test gỡ: áp 0001 → `db:rollback-rules` → mở bằng danh sách migration chỉ có 0000 không lỗi, dữ liệu cũ y nguyên.
- Test diff: chèn 1 gói vào giữa `packs` → đúng 1 thay đổi `packs[size=…]`, không dời các gói sau.
- Test `expectedVersion` sai → từ chối, không ghi.
- Test pre-flight: DB đúng → OK; DB có hash 0000 khác → MISMATCH mã 1, file không đổi (so mtime + hash).
- **Bước tay**: chép `data/pdp-audit.db` của Mac dev (và DB chạy song song của Vi nếu có), chạy `db:check-migrations`, mở bản chép bằng bản build mới → có `pre-migrate-*`, số dòng bảng cũ bằng nhau, `PRAGMA integrity_check` = ok. Ghi kết quả vào báo cáo.
- Test ghi: áp cùng dữ liệu hai lần → lần 2 trả `null`, không thêm dòng lịch sử, `rules_version` không đổi; đổi một giá → đúng 1 `rule_changes` với `path` lá, `old`/`new` đúng; ghi lỗi giữa chừng → không có gì được ghi.
- Test đọc: JSON hỏng ở một hồ sơ → issue chặn có `unit` = hồ sơ đó và `path`; bảng rỗng → `RULES_EMPTY`.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Migration làm hỏng DB của Vi | L | H | Chỉ `CREATE TABLE`; backup tự động trước khi áp; test trên DB có dữ liệu |
| Không quay lại được bản build cũ | M | M | `db:rollback-rules` có test; hoặc khôi phục `pre-migrate-*` |
| DB của Vi không khớp `0000_init` | L | H | Pre-flight `db:check-migrations` trên bản chép trước khi phát hành; cách xử lý đã ghi |
| Hai tiến trình cùng ghi bộ thay đổi | L | M | `BEGIN IMMEDIATE` + so lại trong giao dịch |
| JSON trong cột bị sửa tay sai | L | M | Zod kiểm khi đọc → lỗi chặn có `unit` + `path` |

## Rollback
Thứ tự bắt buộc (revert xoá file 0001 và cả script, bản build cũ gặp DB đã áp 0001 sẽ báo `IncompatibleSchemaError`): 1. dừng web + worker; 2. `npm run db:rollback-rules` **bằng bản build mới** (có backup); 3. `git revert`. Không chạy được script: khôi phục `data/backups/pre-migrate-*.db` (xoá `-wal`/`-shm` trước, theo mục Restore của dev-setup).

## Security Considerations
Một người dùng, máy cục bộ, không đăng nhập; `actor` là chuỗi ghi nhận (không xác thực). Câu lệnh tham số hoá; không nhận SQL từ ngoài.

## Next Steps
Phase 04 đổ dữ liệu từ bản sao Python vào bảng; phase 06 dùng nguồn DB lúc chạy.

## Ghi chú từ phase 02 (đã làm, 2026-12-01)
- Bảng khoá lịch sử thêm `trademarks[word=…]`, `recipients[recipient=…]` (tên người nhận có thể chứa `.`).
- Diff danh sách chữ khoá theo chính chữ (`[=value]`): chuỗi `"a"` ↔ `{value:"a", decision}` là **một** thay đổi, không phải xoá + thêm.
- `pattern_sets`, `variants`, `by_variant_keyword` là map, thứ tự không ngữ nghĩa (không ghi đổi thứ tự).
- Dùng các điểm biên dịch theo đơn vị đã có: `compileProductTypeFiles`, `compileSettingsFile`, `compileRecipientAliasesFile`, `compileOdooColumnsFile`, `compileSeasonsFile`, `compileCollectionChildrenFile` (`{value}|{issues}`); mã lỗi định nghĩa một chỗ ở `lib/rules/rule-issue.ts`.
