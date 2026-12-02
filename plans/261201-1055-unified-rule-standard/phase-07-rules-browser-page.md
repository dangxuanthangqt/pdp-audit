# Phase 07 — Dữ liệu cho trang Quy tắc (view model, read model) + phần sau của báo cáo giá trị Odoo mới

## Context Links
- Phase 06 (đã xong, `16e9061`, merge `4a16787`): `RuleSet.model`, `issues`, cache theo đơn vị; phase 03: `rule_change_sets`, `rule_changes`, `odoo_known_values`
- Plan UI [261201-1558](../261201-1558-evondevkit-ui-ux-redesign/plan.md) phase 10 **dựng 4 trang** `/rules`, `/rules/shared`, `/rules/catalog`, `/rules/history` + phần hiển thị giá trị Odoo mới trên các view model của phase này (chủ dự án 2026-12-01: tách phase 07)

## Overview
Priority P2 · pending · 14h (view model + read model 7h, giá trị Odoo mới 7h). **Chỉ dữ liệu và lô-gic**: không có route, không `.tsx`, không E2E/axe trang (thuộc UI phase 10). Không phụ thuộc plan UI. Xong phase này thì UI phase 10 mới bắt đầu.

## Key Insights
- View model thuần (nhận mô hình + issues + lịch sử, không đọc DB/file), trả **khoá** thay vì câu hiển thị (nhãn trường, nhãn trạng thái tiếng Việt do plan UI/i18n dịch) — tránh chữ giao diện nằm trong `lib`/view model. Giá trị quy tắc giữ nguyên văn (tiếng Anh).
- Các view model này là nền cho màn hình sửa của plan sau (72 hồ sơ + 8 nhóm cấu hình chung).
- Chữ còn nhắc file YAML sau phase 06 đều là markup → chuyển plan UI (xem "Chuyển sang plan UI").

## Requirements
**A. Read model lịch sử** `lib/views/rule-history-read-model.ts` (Drizzle, phân trang 50 bộ, mới nhất trước): bộ thay đổi (thời điểm, ai, nguồn, lý do, số lá đổi); lá của một bộ khi mở (đơn vị, đường dẫn, cũ, mới, hai phiên bản cấu trúc); lọc `unit`, `source` (tham số kiểm theo danh sách hợp lệ); "5 thay đổi gần nhất" cho một đơn vị.

**B. View model** `components/features/rules-reports/rule-standard-view-model.ts` (+ tách file con nếu > 200 dòng) và loader `load-rule-standard.ts` (`loadAllRules()` + read model lịch sử + DISTINCT cấu hình Odoo + read model giá trị Odoo mới):
- `productTypes`: 72 dòng (cấu hình, slug/neo `id`, nhóm, audit, cách tính giá, mẫu tên, Cover/Inside, số cảnh báo, đổi lần cuối) + chi tiết từng dòng (giá theo license với khoá nhãn giá trống `not-sold`/`unknown`, gói, title variants, giá MANUAL, mẫu tên, mô tả, ghi chú, `decision` từng mục, mã quy tắc áp dụng theo `applies_to` + đích `/rules/catalog#<ID>`, cảnh báo gắn theo `unit` + `path`, 5 thay đổi gần nhất + đích `/rules/history?unit=…`). Bộ lọc (nhóm, audit, tìm) là hàm thuần trên dữ liệu.
- `catalog`: từng quy tắc (mã, tên, check item, trạng thái, mục đích, kết quả, `applies_to`, quyết định) + tham số → đích `/rules/shared#shared-<unit>` (neo khoá `shared-<unit>--<key>`) hoặc hồ sơ.
- `shared` (`shared-units-view-model.ts`): 8 nhóm theo thứ tự cố định, mỗi nhóm một neo `shared-<unit>`, danh sách **đúng thứ tự lưu**, khoá nhãn trường, `decision` cạnh giá trị, cảnh báo theo `unit` + `path`, 5 thay đổi gần nhất.
- `history`: dữ liệu bảng bộ thay đổi + khối lỗi/cảnh báo hiện hành gom theo code (đích liên kết) + khối giá trị Odoo mới + tới cutover danh sách 9 bản sao Python để xem (đường dẫn + nội dung, đọc qua `/api/rules?name=` hoặc loader sẵn có).
- **Trạng thái dưới dạng dữ liệu**: `state: 'ok' | 'invalid' | 'stale' | 'empty'` + dòng kỹ thuật chép được + mã thông điệp `RULES_STALE`/`RULES_EMPTY` (câu tiếng Việt do UI hiển thị theo mã, nội dung câu đã chốt ở phase 04); `stale` vẫn trả đủ quy tắc tốt gần nhất.

**C. Giá trị Odoo mới — phần sau** (không đổi kết quả kiểm tra; giữ nguyên các quyết định review đã chốt):
- Trường theo dõi và nguồn "đã biết":

| Trường | Suy từ quy tắc lúc so (không lưu) | Cách so | Ngoài ra |
|---|---|---|---|
| `product_configuration` | cấu hình có hồ sơ (gồm 6 không audit) | đúng nguyên văn | baseline / xác nhận |
| `recipient` | khoá trong `shared/recipients` | `casefold` (như `spelling-recipient.ts`) | baseline / xác nhận |
| `occasion` | `occasions` + `excluded` của `shared/seasons` | đúng nguyên văn | baseline / xác nhận |
| `license_name`, `shopify_status`, `sales_channels` (tách dấu phẩy), `category`, `product_type` | – | đúng nguyên văn | chỉ baseline / xác nhận |

  Bỏ giá trị "chưa đặt" bằng `isNotSetValue` (`lib/sources/odoo-fields.ts`).
- **Baseline**: lần nạp đầu sau khi có tính năng (chưa có `meta.odoo_values_baseline_at`): trong `loadOdoo`, trước khi xoá `odoo_products` cũ, ghi giá trị của các dòng đang có là `acknowledged`/`baseline` + đặt meta cùng giao dịch; rồi so file mới. Cài mới → file đầu là baseline.
- **Ghi khi nạp**: `loadOdoo(h, source, { …, recordValues? })` nhận hàm ghi tuỳ chọn do job truyền (test port với `FakeOdoo` không đổi); chạy sau giao dịch sản phẩm trong try/catch riêng; đặt `meta.odoo_values_for`; lần gọi sau thấy khác nguồn thì **ghi bù** trên `odoo_products` hiện có. Upsert không đụng `status`/xác nhận. Đơn vị cần lỗi hoặc `RULES_STALE` → không ghi, thêm cảnh báo vào kết quả job.
- **Kết quả job**: cả hai nhánh `worker/jobs/odoo-load.ts` thêm `unknownValues` (≤ 50 `{field, value, products}`) + `unknownValuesTotal` (dữ liệu; câu "Odoo có giá trị license mới: 'Bluey' (12 sản phẩm)" do UI phase 10 dựng).
- **Read model** `lib/views/unknown-odoo-values-read-model.ts`: dòng `status = new` **và** chưa được quy tắc hiện hành biết; gộp với `CONFIGURATION_WITHOUT_PROFILE`. Loader riêng cho dashboard `components/features/rules-reports/load-unknown-odoo-values.ts` (UI phase 10 gọi, không sửa loader dashboard).
- **CLI** `npm run odoo:ack-values -- --field … --value … [--note …]` / `--all-new`: một câu `UPDATE`, `ack_source: developer`.

## Chuyển sang plan UI (markup, không làm ở đây)
- `app/(pages)/rules/page.tsx` header "Các file YAML đang dùng để check…" → UI phase 10.
- `components/features/shared/rule-status.tsx` (`RULES_INVALID_REASON` "Sửa file YAML trước", banner "File luật hoặc cấu hình…") → UI phase 03 (sở hữu `components/features/shared/**`).
- `components/features/dashboard/data-age-bar.tsx:23` "File luật sửa lần cuối" → UI phase 04 (dashboard).
- `app/error.tsx:7` `RULE_ERROR = /\.ya?ml: /` không khớp dòng mới `product-types/x › path: msg` → UI phase 03 (ngoại lệ sở hữu, vì 02 đã xong).

## Related Code Files
- Tạo: `lib/views/{rule-history,unknown-odoo-values}-read-model.ts`; `components/features/rules-reports/{rule-standard-view-model,shared-units-view-model,load-rule-standard,load-unknown-odoo-values}.ts`; `lib/odoo-values/{tracked-odoo-fields,collect-odoo-values,known-odoo-values,record-unknown-odoo-values}.ts`; `scripts/ack-odoo-values-cli.ts`; test `tests/unit/views-extra/{rule-history-read-model,unknown-odoo-values-read-model}.test.ts`, `tests/unit/pages/{rule-standard-view-model,shared-units-view-model}.test.ts`, `tests/unit/scan-extra/unknown-odoo-values.test.ts`.
- Sửa: `lib/scan/odoo-load.ts`, `worker/jobs/odoo-load.ts`, `package.json` (`odoo:ack-values`).
- Không đụng: `app/**` (route, `error.tsx`), mọi `.tsx`, `tests/e2e/**`, `components/shell/**`, `components/ui/**`.

## Implementation Steps
1. Read model lịch sử + test (DB `:memory:`, 2 bộ thay đổi). 2. View model 4 trang + loader + test. 3. Giá trị Odoo mới: bảng trường, baseline, hàm ghi + ghi bù, kết quả job, read model, loader dashboard, CLI. 4. Hồi quy.

## Todo List
- [ ] Read model lịch sử
- [ ] View model `/rules`, `/rules/catalog`, `/rules/shared`, `/rules/history` + trạng thái dạng dữ liệu
- [ ] Giá trị Odoo mới: baseline, ghi khi nạp + bù, kết quả job, read model + loader, CLI
- [ ] Báo UI phase 10 + UI 03/04 các mục "chuyển sang plan UI"

## Success Criteria
- `npm run typecheck && npm run lint && npm test` xanh; `npm run test:parity` 1651/1651; `tests/unit/sources-extra/**` không đổi kỳ vọng.
- View model: 72 dòng; nhãn giá trống đúng khoá; đúng 1 `PRICE-REF-*` mỗi hồ sơ audit; mọi đích liên kết trỏ tới neo có thật; 8 nhóm `shared` đúng thứ tự, danh sách giữ thứ tự lưu, neo duy nhất, cảnh báo gắn đúng ô; `stale` vẫn có dữ liệu.
- Giá trị Odoo mới: CSDL có sản phẩm chưa baseline + file có giá trị mới → chỉ giá trị mới được báo; chết giữa chừng rồi gọi lại → ghi bù; xác nhận song song với upsert → giữ `acknowledged`; `recipient` khác hoa thường → không báo; `RULES_STALE` → không ghi, có cảnh báo; > 50 → 50 + tổng; `odoo_products` và kết quả kiểm tra y hệt khi bật/tắt bước ghi.
- Mỗi file < 200 dòng; `git diff --name-only` không có `.tsx`, `app/**`.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| UI phase 10 cần thêm trường view model | M | L | UI hỏi chủ plan quy tắc; thêm trường không đổi trường cũ |
| View model chứa chữ giao diện | M | L | Chỉ trả khoá; test không có chuỗi tiếng Việt trong view model |

## Rollback
`git revert` commit phase (bảng `odoo_known_values` ở lại, vô hại).

## Security Considerations
Chỉ đọc (trừ upsert giá trị Odoo trong worker và CLI xác nhận); tham số lọc kiểm theo danh sách hợp lệ, truy vấn tham số hoá.

## Next Steps
UI phase 10 dựng trang; phase 08 tham chiếu các trang do UI phase 10 dựng.

## Ghi chú khi làm (2026-12-01)
- Sửa thêm `lib/scan/odoo-sources.ts`, `lib/scan/odoo-imports.ts` (truyền hook ghi giá trị; mặc định hook chỉ lấy mốc cho mọi nơi nạp Odoo — review phase 07 W1).
- `--note` của `odoo:ack-values` lưu trong `acknowledged_by` (`developer — <ghi chú>`, ≤200 ký tự); cột `ack_note` riêng để plan màn hình sửa (đi cùng migration của plan đó).
