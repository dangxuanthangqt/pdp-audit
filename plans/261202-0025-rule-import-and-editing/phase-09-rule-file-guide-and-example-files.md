# Phase 09 — Trang hướng dẫn viết tệp + tệp mẫu có test

## Context Links
- Plan hướng dẫn `plans/261201-2156-in-app-user-guide/plan.md` (trang `/guide`, namespace `guide`, nguyên tắc: người đọc không rành kỹ thuật, mọi câu đối chiếu được với code)
- Phase 01: `lib/rules/edit/{rule-file-json-schema,issue-sentence-keys,form-field-descriptors}.ts`, `messages/{vi,en}/ruleIssues.json`
- Phase 02: `prepareRuleChange` qua `rules:import --dry-run`, `GET /api/rules/{export,schema}`
- Catalog `rules/catalog/*.yaml` (mã quy tắc), `shared/naming` (tên `pattern_set`), view model `components/features/rules-reports/rule-catalog-view-model.ts`
- Spec `pdp-audit-web/docs/spec/06-mo-rong-quy-tac.md` §4–5 (nghĩa trường)

## Overview
Priority P2 · 8h · completed. Tệp mẫu + test (lib, chạy được song song 04–08) rồi trang `/guide/rule-file` (chờ `/guide` của plan hướng dẫn).

## Key Insights
- "Không bao giờ cũ": bảng giá trị cho phép (nhóm, `method`, `cover_inside`, `license`, trạng thái từ khoá…) dựng **lúc xem** từ JSON Schema; mã quy tắc từ catalog; tên bộ mẫu/khoá chung từ quy tắc hiện hành. Chỉ phần giải thích nghĩa là chữ viết tay (messages).
- Tệp mẫu là dữ liệu kiểm tra: test chạy mỗi tệp hợp lệ qua `prepareRuleChange` trên `rules-seed.json` (0 lỗi chặn), mỗi tệp lỗi phải ra **đúng mã + đúng đơn vị/đường dẫn + khoá câu** ghi trong `errors/expected.json` → đổi schema mà quên mẫu = test đỏ.
- Mẫu dùng `scope: partial` (không xoá gì khi Vi thử nhập); cấu hình mẫu đặt tên rõ là ví dụ ("Example Card", "Example Wreath") để không đè hồ sơ thật; trang cảnh báo: nhập mẫu sẽ thêm hồ sơ ví dụ (hoàn tác được).
- Dữ liệu quy tắc đã đổi sang chữ trung tính (commit `14369ef`, 2026-12-02); tệp mẫu viết tay không chứa chữ cấm (guard phase 01 quét `rules/examples/**`). Chỉ bộ thay đổi cũ trong lịch sử còn chữ cũ.

## Requirements
1. Tệp mẫu `rules/examples/`:
   - `minimal.json`: partial, 1 hồ sơ `fixed` 2 giá.
   - `full.json`: partial, đủ 8 cách tính giá, giá trống `not-sold` và `unknown`, `patterns` + `pattern_set` + `pass_all`, gói, title variants, giá MANUAL, `cover_inside`, ghi chú, `decision` có người ký + ngày + nguồn; nhóm `seasons` (fixed/range/rule), `odoo-columns` (đủ cột bắt buộc).
   - `errors/*.json` mỗi lỗi thường gặp một tệp: không phải JSON, sai `format`, `format_version` mới hơn, `schema_version` mới hơn, thiếu trường bắt buộc, sai kiểu giá, `method` lạ, đủ hai `patterns`+`pattern_set`, `pattern_set` không có, cấu hình trùng, đơn vị lặp, `kind` không khớp đơn vị, thiếu cột `record_id`, khoá số trong map, `full` thiếu nhóm chung.
   - `errors/expected.json`: `{file: {code, unit, path, sentenceKey}}`.
2. Test `tests/unit/rules-edit/rule-examples.test.ts`: hợp lệ → 0 lỗi chặn + nhập vào DB `:memory:` từ seed thành 1 bộ; lỗi → khớp `expected.json`; mọi tệp trong thư mục đều có trong danh sách (không mẫu mồ côi).
3. `GET /api/rules/examples/[name]` (tên theo danh sách cố định, không ghép đường dẫn) tải tệp; "bộ hiện hành" dùng `/api/rules/export`.
4. Trang `/guide/rule-file` ("Viết tệp quy tắc"): (a) cấu trúc tệp (đầu tệp, đơn vị, `scope` full/partial và hệ quả); (b) nghĩa từng trường của hồ sơ và 8 nhóm (bảng: trường · nghĩa · giá trị cho phép · bắt buộc) — cột "giá trị cho phép"/"bắt buộc" sinh từ `formFieldDescriptors`; (c) mã quy tắc hiện có (từ catalog) và tên bộ mẫu/khoá chung hiện có; (d) lỗi thường gặp: lấy từ `expected.json` + câu `ruleIssues` + nút tải tệp lỗi mẫu; (e) tải: mẫu tối thiểu, mẫu đầy đủ, bộ hiện hành, lược đồ; (f) quy trình: tải bộ hiện hành → sửa → nhập ở `/rules/import` → xem khác biệt/tác động → xác nhận → hoàn tác nếu cần.
5. Một mục dẫn trong `/guide` (1 dòng ở nội dung của plan hướng dẫn) + đường từ `/rules/import`.
6. Câu chữ: người đọc không rành kỹ thuật; tên trường giữ nguyên (là dữ liệu); không "Python"/"1:1".

## Architecture / Data flow
```
JSON Schema (01) ─► formFieldDescriptors ─┐
catalog repo ─► mã quy tắc ───────────────┼─► GuideRuleFilePage(server) ─► bảng sinh lúc xem
quy tắc hiện hành ─► pattern_set, khoá ───┘
rules/examples/errors/expected.json + messages ruleIssues ─► mục "Lỗi thường gặp"
rules/examples/** ─► test (prepareRuleChange) ─► gác chống cũ
```

## Related Code Files
- Tạo: `rules/examples/{minimal,full}.json`, `rules/examples/errors/*.json`, `rules/examples/errors/expected.json`, `lib/rules/edit/rule-examples.ts` (danh sách + đọc), `app/api/rules/examples/[name]/route.ts`, `app/(pages)/guide/rule-file/page.tsx`, `components/features/guide-rule-file/{rule-file-structure-section,field-reference-table,allowed-values-section,common-errors-section,downloads-section,rule-file-workflow-section}.tsx`, `components/features/guide-rule-file/load-rule-file-guide.ts`, `messages/{vi,en}/guideRuleFile.json`, `tests/unit/rules-edit/rule-examples.test.ts`, `tests/unit/pages/guide-rule-file-render.test.ts`, `tests/e2e/guide-rule-file.spec.ts`.
- Sửa: 1 mục trong `components/features/guide/**` (mục dẫn; tuần tự sau phase 04 plan hướng dẫn), `components/features/rules-edit/import/import-file-picker.tsx` (đường dẫn, tuần tự sau 04), `tests/e2e/accessibility.spec.ts`.
- Không đụng: `lib/rules/standard/**`, catalog YAML.

## Implementation Steps
1. RED `rule-examples.test.ts` với `expected.json` trước, tệp sau.
2. Viết mẫu cho tới xanh; chạy `rules:import --dry-run --file rules/examples/full.json` trên bản chép DB dev.
3. Route tải mẫu + test boundary.
4. Loader + trang (server component) → test render (bảng giá trị cho phép khớp enum trong schema).
5. Skill cổng → probe → §8 (namespace `guideRuleFile`) → §9; E2E: tải 4 tệp, mục lỗi hiện đủ, đường tới `/rules/import`.

## Todo List
- [ ] `expected.json` + test (RED)
- [ ] Mẫu tối thiểu, đầy đủ, ~15 tệp lỗi
- [ ] Route tải mẫu
- [ ] Trang hướng dẫn sinh từ schema + catalog
- [ ] Mục dẫn trong `/guide`; E2E + axe

## Success Criteria
- Test mẫu xanh; thêm một giá trị enum vào schema → bảng trên trang tự có (test render), không sửa chữ.
- E2E + axe 0 serious/critical ở `/guide/rule-file`; guard chữ cấm xanh trên `rules/examples/**`.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit/Integration | mẫu hợp lệ/lỗi qua quy trình thật + nhập DB `:memory:` | Mẫu là hợp đồng, chống cũ |
| Unit (render) | bảng sinh từ schema/catalog | "Không bao giờ cũ" |
| E2E | tải tệp, mục lỗi, điều hướng | Người dùng thật |
| axe | trang dài nhiều bảng | WCAG AA (bảng có caption/th) |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Vi nhập mẫu vào dữ liệu thật | M | L | `partial` + tên ví dụ + cảnh báo + hoàn tác |
| Câu nghĩa trường lệch code | M | M | Đối chiếu spec 06 + schema; chủ dự án duyệt nội dung như plan hướng dẫn phase 02 |
| `/guide` chưa có khi tới phase này | M | L | Làm phần mẫu + test trước; trang chờ |

## Rollback
`git revert` (trang + route); tệp mẫu đi cùng test.

## Security Considerations
Tải mẫu theo danh sách tên cố định (không đọc đường dẫn từ URL); tệp tĩnh không bí mật.

## Next Steps
10: docs trỏ tới trang; README.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-09`, nhánh `rule-edit-phase-09`, nền 537ead0 = phase 01–08)
- **Dựng đúng đề xuất đã duyệt** (`phase-09-ui-gate-proposal.md`: 18 dòng ✓, không mục 3b nào; Q1(a) tệp mẫu hợp lệ không có nhóm chung, Q2(a) bảng theo vị trí, Q3(a) trang tĩnh không đọc CSDL, Q4(a) tệp tĩnh `public/rule-examples/`). Không đụng `lib/**`, `app/api`, `worker`, `scripts`, `plans/` (đã kiểm `git diff --name-only` + tệp chưa theo dõi: rỗng).
- **Trang** `/guide/rule-file`: 7 phần (Tệp trông thế nào · Hồ sơ sản phẩm · Cách tính giá · Cấu hình chung · Lỗi thường gặp · Tải tệp · Từ tệp đến quy tắc), 17 bảng (1 hồ sơ + 8 cách tính giá + 8 nhóm chung), 112 dòng, sinh lúc dựng từ `formFieldDescriptors`; cột "Bắt buộc" tính qua chuỗi cha (`price.method` = "Bắt buộc khi có price"; `license` ở `price.prices` tùy chọn, ở `price.packs[]` "Bắt buộc khi có price.packs"). Nghĩa trường viết tay (`field.*`, 85 câu, vi + en) tra bằng `field-meaning-keys.ts`; test buộc mọi trường của lược đồ có câu và mọi câu có trường. Phần "Điều lược đồ không nói được" dùng `x-rules` + câu `ruleIssues.field.*` của app.
- **Tệp mẫu**: `minimal.json` (1 hồ sơ), `every-kind.json` (9 hồ sơ `Example …`: đủ 8 cách tính giá, `not-audited`, 3 kiểu tên, `not-sold`/`unknown`, `{old,new}`, `title_variants`, `manual_prices`, `decision`…), 15 tệp lỗi + `errors/expected.json` (code, đơn vị, đường dẫn, khóa câu, giá trị, dòng kỹ thuật). Trang hiện câu thật bằng `t(sentenceKey, params)` từ `expected.json`.
- **Lệch so với đề xuất / nhiệm vụ (có lý do)**: (a) tên `every-kind.json`, không `full.json` (đề xuất dòng 2); (b) `expected.json` thêm trường `technical` (dòng tiếng Anh dưới câu báo) để trang chỉ ra đúng lỗi khi nhiều lỗi dùng chung một câu (F4); với `not-a-json-file` chỉ ghim `rules: not JSON (…)` vì chữ của bộ đọc JSON đổi theo bản engine; (c) `misspelled-field-name`: `prise` thay `price` ở đầu hồ sơ nên đường dẫn là trống (đề xuất ghi `price`, đó là ca khác: khóa thừa trong `price`); (d) `messages/*/guide-rule-file.json` có 230 câu mỗi ngôn ngữ (đề xuất ước ~120): 85 nghĩa trường, 15 lỗi × (tên + cách sửa), phần còn lại là khung trang và chữ của bảng; (e) dòng lọc: hàng "list/element" (`[]`, `.*`) và các dòng `decision` không có hàng riêng (cha giải thích, `decision` nói một lần) nên 112 dòng thay vì ~145; (f) test render cần `tests/unit/pages/resolve-server-components.ts` (đổi component async thành kết quả trước khi dựng; trang guide trước đây chưa có test render); (g) chỗ giữ `getTranslations` bị mock luôn là vi nên bản en có file test riêng ghi đè mock (`guide-rule-file-render-en.test.ts`); (h) E2E có thêm kịch bản thứ 6: tải `minimal.json` từ trang rồi đưa vào `/rules/import` đến bước xem thay đổi, đợi ảnh hưởng, rồi **Bỏ tệp này** (không áp dụng, không ghi quy tắc; vì vậy không cần dọn và không cần tên xếp sau `rules-undo-history*`; spec tên `guide-rule-file.spec.ts` chỉ đọc); (i) `GUIDE_SIDE_FLOWS` thành union có nhánh `{ id: 'ruleFile', guidePage }` (liên kết dùng chữ của nút `rulesEdit.entry.ruleFile`); (j) cột bảng giữ thứ tự đề xuất (Trường · Nghĩa · Giá trị cho phép · Bắt buộc): ở 1280 có mục lục bên phải thì cột "Bắt buộc" nằm ngoài vùng nhìn và phải cuộn ngang (xem việc xem tay).
- **Gác chữ**: `guide-bold-names-match-ui` và `message-catalog-parity` phủ thêm `guideRuleFile` (13 → 14); `no-forbidden-words` đổi thư mục sang `public/rule-examples` và đòi có tệp để quét; chính tả "xoá/huỷ" → "xóa/hủy" ở 6 chuỗi (rule-issues vi ×5, guide-screen-settings vi ×1), không đụng "khoá".
- **RED thấy trước**: `rule-examples.test.ts` (đỏ vì thiếu module, rồi thiếu tệp: 15 test đỏ cho tệp lỗi khi chưa có `technical`; xanh 24/24 sau khi có tệp); gác `<b>` cho `guideRuleFile`: đã thử đổi `<b>Hoàn tác lần này</b>` thành tên sai: **không bị bắt** trước khi mở rộng bài kiểm, **bị bắt** sau khi mở rộng (rồi trả lại chữ). `guide-field-rows.test.ts`: viết trước mã nhưng chưa chạy đỏ riêng; kiểm bằng cách xóa câu `field.range` khỏi vi → 2 test đỏ, rồi trả lại. Các test render/E2E viết sau mã, chưa thấy đỏ.
- **File theo commit** (không có file nào chạm hai commit):
  1. `public/rule-examples/{minimal,every-kind}.json`, `public/rule-examples/errors/*.json` (15) + `errors/expected.json`; `components/features/guide-rule-file/rule-examples.ts`; `tests/unit/rules-edit/rule-examples.test.ts`; `tests/unit/rules-edit/no-forbidden-words.test.ts`.
  2. `app/(pages)/guide/rule-file/page.tsx`; `components/features/guide-rule-file/{field-meaning-keys.ts,field-rows.ts,field-table.tsx,example-code-block.tsx,mistake-groups.ts,rule-file-guide-body.tsx,rule-file-guide-layout.tsx,rule-file-guide-text.tsx,rule-file-structure-section.tsx,rule-file-profile-section.tsx,rule-file-price-section.tsx,rule-file-shared-section.tsx,rule-file-mistakes-section.tsx,rule-file-mistake-item.tsx,rule-file-downloads-section.tsx,rule-file-workflow-section.tsx}`; `messages/{vi,en}/guide-rule-file.json`; `messages/vi/rule-issues.json`, `messages/vi/guide-screen-settings.json` (chính tả); `tests/unit/rules-edit/guide-field-rows.test.ts`; `tests/unit/ui/guide-bold-names-match-ui.test.ts`; `tests/unit/i18n/message-catalog-parity.test.ts`. (Không có hàng mới ở `GUIDE_SCREEN_PAGES`: route `/guide/…` bị bài kiểm phủ bỏ qua, như đề xuất §5.1.)
  3. `components/features/rules-edit/import/import-file-picker.tsx`, `components/features/rules-edit/rules-edit-routes.ts`, `components/features/guide/guide-sections.ts`, `components/features/guide/guide-workflow-steps.tsx`; `messages/{vi,en}/{rules-edit,guide,guide-screen-rules}.json`; `tests/unit/rules-edit-ui/import-flow-choose.test.ts`.
  4. `tests/unit/pages/{guide-rule-file-render.test.ts,guide-rule-file-render-en.test.ts,resolve-server-components.ts}`; `tests/e2e/guide-rule-file.spec.ts`; `tests/e2e/accessibility.spec.ts` (+1 URL).
- **Cổng (số thật)**: `typecheck` sạch; `lint` sạch; `i18n:scan` trên `components/features/{guide-rule-file,guide,rules-edit}` + `app/(pages)/guide/rule-file` sạch (exit 0); `npm test` đủ **353 file xanh + 3 bỏ qua / 5 240 test xanh + 15 bỏ qua** (nền phase 08: 349 / 5 191; +4 file, +49 test); `npm run build` xanh (có `/guide/rule-file`); E2E `guide-rule-file` + `rules-import*` + `accessibility` + `guide-screens` + `rules-undo-history*` **66 xanh** (2,2 phút); `npm run test:e2e` đủ **103 xanh** (4,8 phút; nền 96 = +6 kịch bản +1 URL axe), DB E2E riêng, `E2E_PYTHON_DB` = golden copy, `E2E_SKIP_BUILD=1` sau `npm run build`. Mỗi lần chỉ một tiến trình Playwright/vitest của worktree này.
- **Việc xem tay (chưa thấy bằng mắt; không có trình duyệt MCP)**. Tôi có chụp ảnh bằng một spec Playwright tạm (đã xóa) và đọc các ảnh 375 (đầu trang, hồ sơ, lỗi thường gặp) và 1280 (đầu trang, hồ sơ, tải tệp): bố cục ổn, nhưng chưa xem 768/1920 và bản en bằng mắt. Cần xem tay ở 375/768/1280/1920, vi + `NEXT_LOCALE=en`: (1) đầu trang: chip mục lục ở 375, mục lục bên phải từ 1280; (2) khối mã tối thiểu (hiện đủ) và `every-kind` (6,8 KB, cuộn trong khung 28rem), cuộn ngang ở 375, viền focus; (3) bảng hồ sơ ở 1280 có cột "Bắt buộc" nằm ngoài khung (phải cuộn ngang, có mờ dần bên phải), bảng nhóm `seasons` (dài nhất), `group` và `price.method` liệt kê giá trị kèm tên Rules; (4) 15 lỗi: dòng kỹ thuật dài, 8 dòng của `full-file-without-shared-units`, khối "Xem tệp", nút tải ≥44px ở 375; (5) hộp cảnh báo "Nhập tệp mẫu thêm hồ sơ thật"; (6) `/rules/import`: thêm chip "Cách viết tệp" (xuống dòng ở 375); `/guide`: mục "Cách viết tệp" ở Làm việc hằng ngày.
- **Chưa kiểm được**: màu/độ tương phản thật (axe jsdom tắt `color-contrast`; axe E2E serious/critical = 0 chạy trên trình duyệt thật); trình đọc màn hình đọc bảng 4 cột; `Ctrl+F` tìm chữ trong khối `<details>` đóng (bảng không nằm trong `<details>`; chỉ khối "Xem tệp" gập).
- **Ghi nhận**: F5 (ba nút "Sao chép" cũ phụ thuộc `navigator.clipboard`) không sửa, ngoài phạm vi; trang mới không dùng clipboard. `docs/` để phase 10 (docs impact: minor: trang hướng dẫn mới, tệp mẫu tĩnh ở `public/rule-examples/`).

### Sửa theo review (02/12, chưa commit; `pdp-audit-web-rule-edit-09/plans/reports/reviewer-261202-rule-edit-phase-09.md`)
- **W1** cột "Bắt buộc" lên vị trí 2 (Trường · Bắt buộc · Nghĩa · Giá trị cho phép) ở `field-table.tsx`; bảng rộng tối thiểu 40rem (trước 44rem), ở 375px vẫn cuộn ngang trong vùng của nó. Chỉ số cột trong test render đã sửa. **Chưa thấy bằng mắt ở 1280**: ảnh đã chụp (scratchpad `p09/shots2/`) nhưng chưa xem.
- **W2** đã đối chiếu mã kiểm: `title_variants` và `title_edge_cases` dùng từ khóa khớp đầu tiên (`lib/checks/price/main-price.ts`), `language_prefixes` bỏ lần lượt theo thứ tự (`lib/checks/naming/spelling-recipient.ts`); `brand_words`, `description_words`, `capitalization_whitelist`, `exclude_keywords` không phụ thuộc thứ tự (Set / `.some`). Câu "thứ tự" tách làm hai khóa `structure.order.matters` và `structure.order.free`, thêm một mệnh đề vào `field.titleVariants`, `field.titleEdgeCases`, `field.languagePrefixes` (vi + en). Danh sách ghim ở hằng `list-order.ts` (`ORDER_MATTERS`, `ORDER_FREE`), test `guide-rule-file-text.test.ts` buộc câu vi/en khớp hằng, tên khớp trường thật của lược đồ, và câu trường nhắc thứ tự.
- **W3** `"not-sold"` và `"unknown"` luôn có dấu nháy, nói rõ "chữ, có dấu nháy" (`field.nonLicense`, `price.intro`, `mistakes.item.price-written-as-text.fix`, `table.type.price`, `table.type.amount`); mọi giá trị chữ khác trong câu cũng có dấu nháy (`"partial"`, `"full"`, các lựa chọn Cover/Inside, `"pass_all"`, `"12-25"`, `"2026-12-02"`…); danh sách "Một trong:" của bảng in bằng `JSON.stringify`. Test: mọi `<code>` phải là tên trần (trường, đường dẫn, đơn vị), chỗ giữ chỗ `{parent}`, hoặc JSON hợp lệ; các giá trị của lược đồ không bao giờ hiện trần. Đã thử gỡ dấu nháy của `"unknown"` → 2 test đỏ, rồi trả lại. Câu "dấu `]`" ở `not-a-json-file` đổi thành lời ("dấu ngoặc vuông đóng").
- **S1** số nói bằng chữ lấy từ lược đồ: `{methods}` (`PRICE_METHODS.length`) và `{shared}` (`SHARED_UNIT_NAMES.length`) truyền sẵn trong `guideRuleFileText`. **S2** test "có 15 tệp" đổi thành so với `MISTAKE_GROUPS`. **S3** `shown` của `guide-field-rows.test.ts` tính theo từng loại đơn vị. **S5** `mistakes.intro` thêm: tệp lỗi chỉ để xem câu báo, đừng sửa rồi nhập thành tệp thật; muốn sửa nhóm chung thì tải bộ quy tắc hiện tại. **Bỏ qua**: S4 (`.gitattributes` cho `public/rule-examples/**`), S8 (nhắc `[]` và `*` ở phần giá và nhóm chung), S6, S7, S9, S10 (ghi nhận, không làm).
- **N1** test render mất khoảng 2,4 s cho cả 13 test (11 vi + 2 en), dưới ngưỡng 15 s. **N2** `/guide/rule-file` được dựng theo từng request (cookie ngôn ngữ; `ƒ` trong kết quả build, như `/guide`), không prerender; đã sửa các chú thích "build time"/"static" ở `rule-examples.ts`, `rule-file-guide-body.tsx`, `page.tsx`.
- **Cổng sau sửa (tôi chạy được trước khi bị dừng)**: `typecheck`, `lint`, `i18n:scan` sạch; `npm test` đủ **354 file xanh + 3 bỏ qua / 5 252 test xanh + 15 bỏ qua** (+1 file, +12 test so với 353 / 5 240); `npm run build` xanh; E2E `guide-rule-file` + `accessibility` + `guide-screens` + `guide` **64 xanh**. **Số của `npm run test:e2e` đủ sau sửa do controller chạy, ghi theo số của controller** (trước sửa: 103 xanh).
- **Manifest sau sửa** (thay đổi so với danh sách trên): **commit 1** thêm sửa `tests/unit/rules-edit/rule-examples.test.ts` (S2, vẫn trong commit 1). **Commit 2** thêm `components/features/guide-rule-file/list-order.ts` và `tests/unit/rules-edit/guide-rule-file-text.test.ts`; sửa thêm `field-table.tsx`, `rule-file-guide-text.tsx`, `rule-file-price-section.tsx`, `rule-file-structure-section.tsx`, `rule-file-guide-body.tsx`, `rule-examples.ts` (chú thích), `app/(pages)/guide/rule-file/page.tsx` (chú thích), `guide-field-rows.test.ts`, và `messages/{vi,en}/guide-rule-file.json`. **Hai file chính tả** `messages/vi/rule-issues.json`, `messages/vi/guide-screen-settings.json`: không thứ gì khác chạm tới, để controller commit riêng. Commit 3 và 4 giữ nguyên danh sách (commit 4: `guide-rule-file-render.test.ts` đổi chỉ số cột và chuỗi có dấu nháy).
- **Danh sách xem tay cập nhật** (375/768/1280/1920, vi + `NEXT_LOCALE=en`): như trên, thêm: (a) **cột "Bắt buộc" ở vị trí 2 ở 1280 có mục lục bên phải: chưa thấy bằng mắt**, cần xem còn cuộn ngang bao nhiêu và cột "Giá trị cho phép" có đọc được; ở 375 xem hai cột đầu (Trường, Bắt buộc) hiện cùng lúc; (b) giá trị trong danh sách "Một trong:" hiện có dấu nháy kèm tên của Rules (`"card" (Thiệp)`); (c) tiêu đề cách tính giá `"fixed" · Giá cố định`; (d) đoạn "Thứ tự trong danh sách" nay có hai đoạn văn.
