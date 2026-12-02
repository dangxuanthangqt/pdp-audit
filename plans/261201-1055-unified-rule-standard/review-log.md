# Nhật ký review của plan 261201-1055-unified-rule-standard

Chuyển từ plan.md để plan.md dưới 80 dòng. Mỗi mục: kết luận + nơi sửa.

## Red Team Review (`plans/reports/red-team-261201-unified-rule-standard.md`)
Nhận 20/21, đã vào file phase: C1 khảo sát + parse lại bằng schema cũ (02) · C2 danh mục consumer/test (06) · C3 bản sao giữ tới 09 (04, 06) · C4 baseline (06) · W1 cổng nay đi qua CSDL (04) · W2 mặc định `unknown` · W3 pattern set từ anchor, annotation theo tên cấu hình · W5 catalog không chép câu thông báo · W6 DSL `params` · W7 chỉ lỗi cấu trúc chặn · W9 sắp code unit, CRLF · W10/W12 test cache, chống ghi · W11 một commit/phase · S1 · S4 3 route · S5 chỉ số đếm. **Không còn áp dụng** (bỏ YAML hồ sơ): W4 (nay khối "Nguồn Python" ở `/rules/history`), W8, S3 (JSON Schema cho YAML). **Từ chối S2**: chủ dự án chốt đồng bộ một chiều từ Python tới cutover.

## Second Review (`plans/reports/reviewer-261201-unified-rule-standard-second-review.md`)
Nhận 12/12 + S-1, S-3–S-7; S-2 một phần (giữ `NAME_PATTERN_OVERLAP`, `UNUSED_SHARED_PARAM` vì chủ dự án yêu cầu). Vẫn áp dụng: W-1 `applies_to` · W-2 outcomes theo bảng spec · W-4/W-5 consumer + tiêu chí grep · W-6 baseline · W-8 sync 9 YAML · W-10 4 danh sách mô tả · W-11 giữ `python-parsed-rules.json` · W-12 xuất lại golden. **Không còn áp dụng**: W-3 (thứ tự 01/02 nay qua mô hình), W-7 (cache theo stat file → theo `rules_version`), W-9 (lệnh idempotent cho file sinh), S-1 `--seed-notes`.

## DB Review (`plans/reports/reviewer-261201-unified-rule-standard-db-review.md`, đã đối chiếu code)
| # | Kết luận | Thay đổi |
|---|---|---|
| W1 | Nhận | Vân tay gồm annotations + `IMPORTER_VERSION`, ghi cả khi không đổi (04) |
| W2 | Nhận | Kiểm trước khi ghi; lỗi ghi một lần/vân tay; `RULES_STALE` chặn, câu tiếng Việt; chặn ghi đè `ui` (04) |
| W3 | Nhận | `ensureRulesCurrent` chỉ ở `loadAllRules` (lười), worker, `db:migrate` (06) |
| W4 | Nhận | `loadCheckRules` một ảnh chụp (06) |
| W5 | Nhận | Cache `(source.id, version)` đọc trong giao dịch; test hai handle (03, 06) |
| W6 | Nhận | Script gỡ an toàn, gỡ trước revert, chặn sau cutover (03, 09) |
| W7 | Nhận | `RuleIssue`/`decision` sang 02; `02 → (01 ∥ 03)` |
| W8 | Nhận | `setupFiles` trong `sharedOptions`, nhà máy lười (04) |
| W9 | Nhận | `EXPECTED_TABLES`, bước tay trên DB thật + `db:check-migrations`, `0000` đóng băng (03, 08) |
| W10 | Nhận | Đường dẫn khoá tự nhiên, `expectedVersion`, bỏ CHECK `source` (03) |
| W11 | Nhận | Sở hữu file; 3 route `force-dynamic`, build không đụng DB (07); effort tách |
| S1, S3, S6–S9 | Nhận | Cột `text` + parse theo dòng; tiêu chí 5 phase 06 bắt buộc; `.gitattributes`; chống ghi hash+mtime; một kết nối worker; ghi đổi `/api/rules` |
| S2, S5, S4 | Theo controller / ghi nhận | `rule_catalog_notes` sang plan sau; giữ `validateUnitChange`; 3 chuẩn hoá của cổng đã xác nhận |

## Added-scope Review (`pdp-audit-web/plans/reports/reviewer-261201-unified-rule-standard-added-scope-review.md`, đã đối chiếu code)
| # | Kết luận | Thay đổi |
|---|---|---|
| C1 | Nhận | Chặn ghi đè và điều kiện 2 của `db:rollback-rules` bỏ qua bộ `upgrade`; test `upgrade` → sync → nhập được (03, 04) |
| W1 | Nhận | `applyManualChildren(h, source?: string \| CollectionChildren)`; đường dẫn đọc bằng `read-manual-children-file.ts` (ở lại sau 09); test port + contract không đổi (06) |
| W2 | Nhận | Cache theo đơn vị; `loadSeasonsConfig`/`loadOdooColumns`/`loadCollectionChildren` chỉ đọc đơn vị của mình; bỏ `*Unit()`; test job catalog khi hồ sơ lỗi/`RULES_STALE` (05, 06) |
| W3 | Nhận (controller 2) | Thứ tự là ngữ nghĩa: đổi thứ tự → một thay đổi cả danh sách (03) |
| W4 | Nhận | Ngữ pháp đường dẫn + thoát ký tự, `formatRulePath`/`parseRulePath`; mảng chuỗi theo giá trị `[=x]` (03) |
| W5 | Nhận | Đầu trang truyền vào; `scope: full\|partial`; reader từ chối unit trùng/kind sai/slug sai (04, 09) |
| W6 | Nhận | Baseline từ `odoo_products` hiện có trước khi thay, meta `odoo_values_baseline_at` (07) |
| W7 | Nhận | Bảng trường → nguồn; `isNotSetValue`; recipient casefold; banner lọc theo quy tắc hiện hành; quy tắc lỗi → không ghi; hàm ghi truyền vào `loadOdoo` (07) |
| W8 | Nhận | `first/last_seen_at` + nguồn thay id; `odoo_values_for` bù khi chết; upsert không đụng xác nhận; trần 50; cả hai nhánh job (03, 07) |
| W9 | Nhận (controller 3) | Chặn chỉ `record_id` + 2 cột thành phần (Python `odoo.py:90,102,104`); còn lại cảnh báo, không chặn nạp Odoo (05) |
| W10 | Nhận | `CHILDREN_DUPLICATE_HANDLE` chặn, không phân biệt hoa thường (05) |
| W11 | Nhận (controller 1) | Thêm `settings-view.tsx:53`, `load-settings.ts`, `season-part-a.tsx:50`, `bubble-table.tsx:18`, `fetch-contract.ts:92`; grep mở rộng + `git grep` cả repo; bỏ biến môi trường ở `.env.example`/`vitest.*`, cảnh báo khi còn đặt (06) |
| W12 | Nhận | 80 đơn vị; 4 lỗi nâng ở cutover; spec 05 + dev-setup:226; DSL `shared:<đơn vị>`; miễn `UNUSED_SHARED_PARAM` cho 2 đơn vị nạp dữ liệu (01, 04, 05, 08, 09) |
| W13 | Nhận | Nguồn CSDL nâng dòng cũ trong bộ nhớ; `applyRuleChangeSet` từ chối khi còn dòng cũ (03) |
| S1, S3, S4, S5 | Nhận | `resolution` chỉ còn `notes`; đặt tên file + lệnh test; test `odoo_known_values` qua migrate/rollback; ghi giới hạn nhập tệp cũ |
| S2 | Nhận một phần | Thêm ghi chú bước theo loại đơn vị; **giữ** `RULE_SCHEMA_UNKNOWN` riêng (thông điệp rõ hơn, chi phí gần 0) |
| S6 | Ghi nhận | Không cần sửa |

