# Phase 07 — Giá trị Odoo mới: xác nhận, tạo hồ sơ một bước; ghi chú danh mục

## Context Links
- `pdp-audit-web/lib/odoo-values/{acknowledge-odoo-values,known-odoo-values,tracked-odoo-fields}.ts`, `lib/db/schema/odoo-known-values.ts` (`ODOO_ACK_SOURCES`, cột `ack_note` từ 0002), `scripts/ack-odoo-values-cli.ts`
- `lib/views/unknown-odoo-values-read-model.ts`, `components/features/rules-reports/{unknown-odoo-values-block.tsx,load-unknown-odoo-values.ts}`, `components/features/dashboard/unknown-odoo-values-banner.tsx`
- Catalog: `rules/catalog/*.yaml`, `lib/rules/catalog/catalog-schema.ts`, `components/features/rules-reports/{rule-catalog-rule-card.tsx,rule-catalog-view-model.ts}`; bảng `rule_catalog_notes` (0002)
- Plan quy tắc `plan.md` quyết định 2026-12-01 (ghi chú Vi chuyển sang plan sau), phase 07 kia "Ghi chú khi làm" (`ack_note`)
- Phase 02 `apply-rule-draft.ts`, phase 05 form hồ sơ

## Overview
Priority P2 · 8h · completed. Lib (RED trước) + 2 khối UI trên trang đã có.

## Key Insights
- Xác nhận hiện chỉ qua CLI (`ack_source: developer`, ghi chú nhét vào `acknowledged_by`). Thêm nguồn `app` + `ack_note` riêng; CLI giữ nguyên hành vi (chỉ chuyển ghi chú sang cột mới).
- Upsert khi nạp Odoo không đụng `status`/xác nhận (quy ước của `recordOdooValueSightings`) → xác nhận trên web an toàn khi nạp chạy song song.
- "Tạo hồ sơ từ giá trị trong một bước": giá trị `product_configuration` mới → chọn hồ sơ mẫu → form 05 điền sẵn (`new?from=<slug>&configuration=<giá trị>&ack=1`) → áp dụng ghi bộ `ui` **và** xác nhận giá trị trong **cùng giao dịch** (`ack_odoo_json` trên bản nháp). Không tạo đường ghi thứ hai.
- `recipient`/`occasion` mới: xác nhận, hoặc đường tới form nhóm `recipients`/`seasons` (06). Các trường khác: chỉ xác nhận.
- Ghi chú danh mục: catalog là code của lập trình viên (không sửa YAML); ghi chú/quyết định của Vi là dữ liệu CSDL theo mã quy tắc. Mã không bao giờ bị xoá khỏi catalog (spec 06: ngừng = `status: disabled`) → không có ghi chú mồ côi. Không vào tệp quy tắc, không vào lịch sử quy tắc (catalog không thuộc tệp) — lưu `updated_at/by`; backup CSDL giữ chúng (câu hỏi mở nếu cần lịch sử).

## Requirements
1. `acknowledgeOdooValues(h, {field, values, by, note, source:'app'|'developer'})`: `ODOO_ACK_SOURCES += 'app'`; một câu `UPDATE` chỉ dòng `new`; CLI chuyển `--note` sang `ack_note`.
2. `POST /api/odoo-values/ack` `{field, value, note?}` (field trong danh sách theo dõi, value ≤ 200 ký tự).
3. `apply-rule-draft.ts`: nếu bản nháp có `ack_odoo_json` → xác nhận trong cùng giao dịch sau `applyRuleChangeSet`; lỗi → cả hai lùi.
4. Khối giá trị Odoo mới (trang lịch sử + banner dashboard dẫn tới đó): mỗi dòng nút "Xác nhận" (hộp ghi chú tuỳ chọn); dòng `product_configuration` thêm "Tạo hồ sơ…" (chọn hồ sơ mẫu, gợi ý theo nhóm trùng tiền tố); `recipient`/`occasion` thêm đường tới form nhóm.
5. Ghi chú danh mục: `lib/rules/catalog-notes/{catalog-notes-store,catalog-note-schema}.ts` (note ≤ 2000, `decision` theo `Decision`; `rule_id` phải có trong catalog repo); `GET/PUT /api/rules/catalog-notes/[ruleId]`; trên thẻ quy tắc `/rules/catalog`: hiện ghi chú + quyết định, nút "Sửa ghi chú".
6. Nhãn nguồn xác nhận "Xác nhận trên app"; không chữ "Python".

## Architecture / Data flow
```
Khối giá trị mới ─ Xác nhận ─► POST /api/odoo-values/ack ─► UPDATE odoo_known_values (status new→acknowledged, ack_source app, ack_note)
                └ Tạo hồ sơ ─► /rules/product-types/new?from&configuration&ack=1 ─► form 05 ─► draft{ack_odoo_json}
                               ─► apply: BEGIN ─ applyRuleChangeSet(ui) ─ acknowledge ─ COMMIT
Thẻ catalog ─ Sửa ghi chú ─► PUT /api/rules/catalog-notes/[id] ─► rule_catalog_notes upsert
```

## Related Code Files
- Tạo: `lib/rules/catalog-notes/{catalog-notes-store,catalog-note-schema}.ts`, `app/api/odoo-values/ack/route.ts`, `app/api/rules/catalog-notes/[ruleId]/route.ts`, `components/features/rules-edit/odoo-values/{odoo-value-actions,create-profile-from-value-dialog}.tsx`, `components/features/rules-edit/catalog-notes/{catalog-note-view,catalog-note-editor}.tsx`, `messages/{vi,en}/rulesOdooNotes.json`, test `tests/unit/rules-edit/{acknowledge-odoo-values-app,catalog-notes-store,apply-draft-with-ack}.test.ts`, `tests/e2e/rules-odoo-values-and-notes.spec.ts`.
- Sửa: `lib/odoo-values/acknowledge-odoo-values.ts`, `lib/db/schema/odoo-known-values.ts` (enum), `scripts/ack-odoo-values-cli.ts` (ghi chú → cột), `lib/rules/edit/apply-rule-draft.ts` (tuần tự sau 02), `components/features/rules-reports/{unknown-odoo-values-block,rule-catalog-rule-card}.tsx` (gắn khối hành động, 1–3 dòng), `app/(pages)/rules/product-types/new/page.tsx` (đọc `configuration`, `ack` — tuần tự sau 05), `tests/e2e/accessibility.spec.ts`.
- Không đụng: `lib/scan/odoo-load.ts`, `worker/jobs/odoo-load.ts`, `lib/checks/**`.

## Implementation Steps
1. RED: xác nhận `app` + ghi chú; xác nhận song song với upsert nạp giữ `acknowledged`; bản nháp có ack: thành công → cả hai, xung đột phiên bản → không cái nào; ghi chú mã không có → 400.
2. Lib + API + CLI.
3. UI hai khối → RED E2E: giá trị mới (DB E2E nạp tệp Odoo có cấu hình lạ) → tạo hồ sơ từ hồ sơ mẫu → giá trị biến khỏi danh sách + hồ sơ mới có; xác nhận `license_name` mới; sửa ghi chú catalog.
4. Skill (khối trên trang có sẵn: cổng nhỏ) → probe trên bản chép → §8.

## Todo List
- [ ] Xác nhận nguồn `app` + `ack_note` + CLI
- [ ] Ack trong giao dịch áp dụng bản nháp
- [ ] Ghi chú danh mục: store, API, UI
- [ ] Khối hành động giá trị mới + tạo hồ sơ
- [ ] E2E + axe

## Success Criteria
- `npm test` xanh (an toàn bắt buộc: ghi dữ liệu); E2E 3 kịch bản; axe 0 serious/critical.
- Tạo hồ sơ từ giá trị: đúng 1 bộ `ui` + giá trị `acknowledged` bởi `app`, cùng giao dịch (test lỗi giữa chừng → không cái nào).
- `odoo_products`, kết quả kiểm tra không đổi khi xác nhận (chỉ báo cáo).

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Integration (SQLite thật) | xác nhận, ack trong giao dịch, ghi chú, đồng thời với upsert | Ghi dữ liệu |
| Route | 2 API + guard | Hợp đồng |
| E2E | 3 luồng | Một bước thật cho Vi |
| axe | `/rules/history` (khối mới), `/rules/catalog` (editor mở) | WCAG AA |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Ack và hồ sơ lệch nhau | L | M | Một giao dịch; test lùi |
| Vi xác nhận nhầm | M | L | Ghi người + thời điểm + ghi chú; CLI/SQL đặt lại `new` (ghi docs) |
| Ghi chú cần lịch sử | M | L | Câu hỏi mở; hiện giữ `updated_at/by` |

## Rollback
`git revert`; `ack_source = app` vẫn đọc được bởi code cũ? Enum kiểm trong code → code cũ báo giá trị lạ: rollback kèm `UPDATE ... SET ack_source='developer' WHERE ack_source='app'` (ghi trong docs rollback).

## Security Considerations
Field kiểm theo danh sách theo dõi; value/ghi chú giới hạn độ dài; truy vấn tham số hoá; localhost + `rejectCrossSite`.

## Next Steps
10 docs (spec 06 mục 7: cột "Mục tiêu" thành hiện tại).

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-07`, nhánh `rule-edit-phase-07`, nền 8673eef = phase 01–06)
- **Dựng theo đề xuất đã duyệt** (`phase-07-ui-gate-proposal.md`: 21 dòng ✓, không mục 3b nào; Q1(b) không đánh dấu trong lần lưu hồ sơ, Q2(a) hộp "Tạo hồ sơ" có ô "Bắt đầu từ" tìm được + tối đa 3 gợi ý + "Hồ sơ trống", Q3(a) không nút hoàn lại, Q4(a) giữ `Not Set` trong khung "Chưa có hồ sơ", Q5(a) một phase 5 commit). Không `ack=1` ở link, không đụng đường bản nháp (F1 không áp dụng).
- **Commit 1 — ack (lib, an toàn bắt buộc)**: `ODOO_ACK_SOURCES += 'app'`; `acknowledgeOdooValues` nhận `source` (mặc định `developer`) và `note` (vào `ack_note`, qua `cleanAckNote`: một dòng, ≤200); `ackedBy` bỏ (không còn ai dùng). CLI ghi `acknowledged_by = developer` và ghi chú ở `ack_note` (**đổi hợp đồng có chủ ý**: test cũ `unknown-odoo-values-read-model.test.ts` sửa kỳ vọng, dòng cũ giữ dạng cũ). `POST /api/odoo-values/ack` `{field, value, note?}` → `{acknowledged: 0|1}`: field trong 8 trường theo dõi, value 1–200 không cắt khoảng trắng, note ≤200, người = `webActor()`; strictObject; 0 không phải lỗi; không tạo bộ thay đổi, không sao lưu. RED chạy trước (6 test đỏ vì lý do đúng). Test: `acknowledge-odoo-values-app` (SQLite thật; chỉ dòng `new`; lần hai trả 0; nạp Odoo thấy lại giữ `acknowledged`), `odoo-ack-api` (route thật, 400/415/guard).
- **Commit 2 — ghi chú danh mục (lib)**: `lib/rules/catalog-notes/{catalog-note-schema,catalog-notes-store}.ts`; `PUT/DELETE /api/rules/catalog-notes/[ruleId]` (không GET). Schema: note cắt khoảng trắng 1–2000; quyết định tùy chọn, `decided_by` và `source` bắt buộc (không rỗng sau khi cắt), `decided_on` là ngày thật. Mã không có trong catalog hoặc không dạng mã → 404 (không phân biệt hai loại). `DELETE` luôn 200 khi mã có trong catalog. Quyết định hỏng trong bảng đọc ra là "không có quyết định", không ném lỗi. Test viết trước khi có mã (mô-đun chưa có, nên đỏ vì import; tôi **không** chạy riêng một lần đỏ ghi lại như commit 1/3).
- **Commit 3 — sửa phase 05**: prop `baseline?: ProductType | null` ở `profile-editor.tsx` (vắng = giá trị lúc mở như cũ; `null` = hồ sơ trống). RED trước (2/4 test đỏ, 2 test giữ hành vi cũ xanh cả trước lẫn sau). **Lệch**: phần nối `baseline={data.baseline}` ở `new/page.tsx` nằm ở **commit 4** (trước khi có `?configuration=` nó không có gì để truyền; để ở commit 3 là mã chết).
- **Commit 4 — UI giá trị Odoo (dòng 4–10, 12, 13)**: `components/features/rules-edit/odoo-values/*` (`odoo-values-table` client giữ trạng thái, vùng `status`, focus sau làm mới; `odoo-value-actions`; `odoo-ack-dialog`; `create-profile-from-value-dialog`; `template-suggestions`; `from-odoo-value-banner`; `odoo-value-api`). Khối `unknown-odoo-values-block` thành khung mỏng (Panel + dòng nguồn) bọc `OdooValuesTable`; thêm cột "Việc làm". `?configuration=` ở `new/page.tsx` + `load-profile-edit` (`configurationParam`: cắt khoảng trắng, ≤200, mảng/rỗng bị bỏ; `baseline`; `fromOdoo.products` từ một câu COUNT, `null` khi không có sản phẩm). `loadRuleHistory` trả thêm `profiles` (cho ô chọn mẫu). Trạng thái "Chưa nạp file Odoo" chỉ ở nhánh rỗng (khi còn dòng của lần nạp cũ thì vẫn liệt kê, có nút). Gợi ý trên 72 hồ sơ thật: đúng 4/12 cấu hình thiếu hồ sơ có gợi ý (`Not Set`, `Wrap Pack`, `Service-Shipping Charge`, `Giant Card`), `Apparel` không. **Combobox trong Dialog chạy tốt** (jsdom: chọn bằng chuột, tìm, hộp không đóng khi chọn; E2E thật: cũng vậy) nên không cần phương án `<select>` nhóm.
- **Commit 5 — ghi chú danh mục UI (dòng 16–21)**: `rules-edit/catalog-notes/{catalog-note-view,catalog-note-editor,catalog-note-api}`; thẻ `rule-catalog-rule-card` thêm khối "Ghi chú của bạn" (dòng quyết định của lập trình viên giữ nguyên, quyết định của ghi chú hiện riêng bên trong khối); `catalogView` nhận `notes` (mặc định rỗng, test cũ không đổi) và `notesUnreadable`; `loadRuleCatalog` đọc ghi chú trong try/catch (hỏng → mỗi thẻ có một dòng "Không đọc được ghi chú.", trang vẫn hiện) và trả `actor`/`today` cho nút "Điền: tôi, hôm nay". Trình sửa mở ngay trong thẻ; luật quyết định kiểm ở client như server; Xóa ghi chú hỏi lại bằng `ConfirmDialog`.
- **Chữ và guide**: `rules-odoo-notes.json` (seen / create / shared / note), `odoo-values.json` (cột "Việc làm", "Chưa nạp file Odoo" + link), `rules-profile-edit.json` (`fromOdoo`), `guide-screen-rules.json` (lịch sử: `colActions`, `ctlOdooSeen/Create/Shared`, `hiOdooNotLoaded`, câu `hiOdoo` và `hiNewValues` viết lại; `peFromOdoo`; danh mục: `catNote`, `catNoteEdit`; `purpose.when` + `purpose.edit`), 3 file spec guide. Bản en sửa chữ so với bảng §4 của đề xuất để tên trợ năng **chứa** chữ nhìn thấy (label-in-name): "Mark as seen: {field} {value}" (đề xuất: "Mark {field}: {value} as seen"), "Create profile for {value}" (đề xuất: "Create a profile for {value}"). Ô nội dung ghi chú tên "Nội dung ghi chú" / "Note text" (không phải "Ghi chú": trùng tên với ô "Ghi chú" của phần Quyết định trong cùng trình sửa). Bold trong guide `Nguồn dữ liệu · Jobs` (đúng tên trên màn, không phải "Nguồn dữ liệu").
- **Test mới (unit)**: `rules-edit/` acknowledge-odoo-values-app 5, odoo-ack-api 10, catalog-notes-store 8, catalog-notes-api 12; `rules-edit-ui/` profile-editor-baseline 4, template-suggestions 4, odoo-values-table 14, catalog-note-editor 8; `pages/` new-profile-configuration 8, catalog-notes-page 4; 1 test cũ sửa kỳ vọng (CLI). E2E `tests/e2e/rules-odoo-values-and-notes.spec.ts` 4 kịch bản (mark-as-seen; create-profile; catalog-note; axe-and-375) **nạp file Odoo thật trong spec** (Nguồn dữ liệu, helper `uploadOdooExport` + `writeOdooExport({extra})`: license `E2E Bluey`, cấu hình `E2E Giant Card`); `saveKnownValues/restoreKnownValues` khôi phục `odoo_known_values` và hai khóa meta baseline (`restoreOdooData` không dọn chúng), `restoreOdooData` trả sản phẩm Odoo; hồ sơ tạo ra được hoàn tác bằng API trong `finally`, ghi chú xóa bằng SQL ở `finally`. Không cần `odoo-upload.spec` chạy trước: nếu chưa có baseline thì lần nạp đầu của spec baseline sản phẩm có sẵn. `accessibility.spec` thêm `/rules/product-types/new?configuration=Giant+Card`.
- **Cổng**: `typecheck` sạch; `lint` sạch; `i18n:scan` trên `components/features/{rules-edit,rules-reports,guide,dashboard}` + `app/(pages)/rules` sạch; `npm test` **341 file xanh + 3 bỏ qua / 5 138 test xanh + 15 bỏ qua** (nền phase 06 ghi 331 / 5 060; +10 file, 77 test mới); `npm run build` xanh; E2E rules-odoo-values + rules-profile-edit + rules-shared-edit* + rules-import* + odoo-upload + rules-browser + accessibility + guide-screens **72 xanh** (3,1 phút); `npm run test:e2e` đủ **89 xanh** (4,1 phút; nền phase 06: 84 = +4 kịch bản mới + 1 URL axe), DB E2E riêng, `E2E_PYTHON_DB` = golden copy. `git diff --name-only` + file chưa theo dõi dưới `lib/**`, `app/api`, `worker`, `scripts`: chỉ `lib/db/schema/odoo-known-values.ts`, `lib/odoo-values/acknowledge-odoo-values.ts`, `scripts/ack-odoo-values-cli.ts`, `app/api/odoo-values/ack/route.ts`, `app/api/rules/catalog-notes/[ruleId]/route.ts`, `lib/rules/catalog-notes/{catalog-note-schema,catalog-notes-store}.ts`; không có `lib/checks/**`, `worker/**`. Không file mã nào ≥ 200 dòng (lớn nhất `profile-editor.tsx` 179).
- **File chạm ở hai commit** (để tách hunk): `messages/{vi,en}/rules-odoo-notes.json` (c4: `seen`/`create`/`shared`; c5: `note`), `messages/{vi,en}/guide-screen-rules.json` (c4: `history`, `profileEdit`, `purpose.when`; c5: `catalog`, `purpose.edit`), `components/features/rules-reports/load-rule-standard.ts` (c4: `profiles` ở `loadRuleHistory`; c5: ghi chú ở `loadRuleCatalog`), `tests/e2e/rules-odoo-values-and-notes.spec.ts` (một file: c4 cần test 1, 2 và phần axe không dính catalog; test 3 và hai khối catalog trong test 4 thuộc c5; nếu muốn mỗi commit tự xanh thì đặt cả file ở c5). Không lệch thứ tự khác: c1→c2→c3→c4→c5 từng cái xanh riêng (c4 không cần gì của c5; c5 không cần gì của c4 ngoài namespace chữ).
- **Chưa thấy bằng mắt** (không có trình duyệt MCP; người dùng xem tay): 375/768/1280/1920, vi + `NEXT_LOCALE=en`, trên bản chép dữ liệu (`PDP_DATA_DIR=<bản chép>`): (1) `/rules/history`: khung có dòng (12 dòng thiếu hồ sơ + giá trị mới), cột "Việc làm" cuộn ngang ở 375 (nút ≥44px), rỗng, "Chưa nạp file Odoo"; hộp "Đã xem" (ô ghi chú, đếm, lỗi), hộp "Tạo hồ sơ" (Combobox mở, danh sách dài, tên dài `Service-Shipping Charge`), thanh trạng thái sau khi đánh dấu và vị trí focus; (2) `/rules/product-types/new?from=…&configuration=…` (hai banner cạnh nhau, ô Cấu hình điền sẵn, nút "Xem thay đổi" mở); (3) `/rules/catalog`: thẻ có ghi chú / chưa có, ghi chú nhiều dòng dài, trình sửa mở (ô, đếm, phần Quyết định gập/mở, ba nút ở 375), hộp hỏi xóa. Đã kiểm bằng máy: axe 0 serious/critical (E2E, gồm tương phản thật của trình duyệt) ở tất cả các trạng thái trên, không cuộn ngang ở 375 cho history, add-page, catalog (trình sửa mở) và hộp "Tạo hồ sơ" nằm trong khung 375.
- **Không làm / ghi nhận**: docs (`docs/dev-setup.md` vẫn ghi "Vi on a page in a later plan", câu SQL đưa giá trị về `new`, rollback `ack_source='app'`) để phase 10; không `ack=1`, không 3b nào; `Not Set` giữ nguyên (Q4a); khung chỉ hiện dòng `new` nên nhãn "Xác nhận trên app" của spec không có chỗ hiện (F7). Không đọc được docs đóng gói của Next (hook chặn); chỉ dùng `useRouter().refresh()`, `useTransition`. Một nhắc về DRY: `ACK_NOTE_MAX` và `CATALOG_NOTE_MAX` lặp lại hằng của lib vì lib chạm DB nên trình duyệt không import được; hai test ghim bằng nhau (như `REASON_MAX` ở phase 05).
- **Sửa theo review (02/12, chưa commit)** (`plans/reports/reviewer-261202-rule-edit-phase-07.md`; mỗi sửa có test đỏ trước):
  - **W1** `odoo-values-table.tsx`: `data-row-key` mang NUL, trình duyệt đổi thành U+FFFD nên tra focus sau "Đã xem" không bao giờ khớp trên trang dựng ở server. Khóa React giữ NUL; thuộc tính là `encodeURIComponent(rowKey)` và so sánh bằng cùng hàm (`rowAttr`). Test mới `odoo-values-table-server-render` (dựng chuỗi HTML bằng `renderToString`, nhét vào jsdom, `hydrateRoot`, đánh dấu một giá trị, render lại ít hàng: focus phải tới nút của hàng kế; hàng cuối thì tiêu đề khung; và không còn NUL/U+FFFD trong thuộc tính). E2E `mark-as-seen` thêm kiểm focus sau khi đánh dấu.
  - **W2** `catalog-note-schema.ts`: `decided_by` và `source` ≤ 200, ghi chú của quyết định ≤ 2000 (`DECISION_TEXT_MAX`, `DECISION_NOTE_MAX`; ghi chú chính vẫn 1–2000). Client không lặp giới hạn này (ô Quyết định dùng chung không có `maxLength`), nên lỗi 400 của server hiện trong dòng `alert` của trình sửa. Test: schema + API 400 cho ba trường quá dài.
  - **W4** `readNotes` ghi `console.error('[catalog-notes] read failed:', err)` rồi vẫn trả `null` (thẻ vẫn hiện dòng "Không đọc được ghi chú"); `odooProductCount` trong `loadProfileEdit` bọc try/catch, ghi `console.error('[odoo-products] count failed:', err)` và trả `null` (banner không có số, trang thêm vẫn mở). Test cho cả hai.
  - **W3** (không đổi mã): rollback của `ack_source = 'app'` làm mất `ack_note`; `rollback-rules-migration.ts` đã chặn bằng `--force` khi có `ack_note` khác rỗng. Nội dung ghi vào docs để phase 10.
  - **Cổng sau sửa theo review**: `typecheck`, `lint`, `i18n:scan` sạch; `npm test` 342 file xanh + 3 bỏ qua / 5 146 test xanh + 15 bỏ qua (+1 file, +8 test); `npm run build` xanh; E2E rules-odoo-values + accessibility + rules-profile-edit 44 xanh; `npm run test:e2e` đủ 89 xanh (3,9 phút).
