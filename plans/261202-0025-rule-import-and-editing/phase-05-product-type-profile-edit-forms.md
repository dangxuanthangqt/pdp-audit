# Phase 05 — Sửa tay hồ sơ loại sản phẩm: form, nhân bản, khoá phiên bản

## Context Links
- Schema: `pdp-audit-web/lib/rules/standard/{schemas-product-type,schemas-product-type-price,schemas-map-key}.ts`, `lib/rules/decision-schema.ts`
- Kiểm: `lib/rules/standard/validate-unit-change.ts` (qua `prepareRuleChange` phase 01); mô tả trường `lib/rules/edit/form-field-descriptors.ts`
- Trang xem (UI 10): `components/features/rules-reports/{product-type-table,product-type-row-detail,product-type-price-tables,product-type-detail-view-model,product-type-price-view-model}.tsx|ts`, `rule-links.ts`
- Khối duyệt phase 04; `page-phase-procedure.md`; `DESIGN.md`

## Overview
Priority P1 · 14h · completed. Phase trang + component trường dùng chung (`fields/**`, phase 06 dùng lại). Lô-gic chuyển đổi form ↔ giá trị là nghiệp vụ → RED trước.

## Key Insights
- Hồ sơ có 8 cách tính giá (`fixed`, `variants`, `wreath_age`, `nesting`, `peer_mode`, `by_pack_size`, `by_variant_keyword`, `pack`), giá trống `null` = `not-sold`/`unknown` (nhãn đã có ở view model), `name` đúng một trong `patterns|pattern_set|rule`, `description.cover_inside`, `notes`, `decision` từng mục. Form tự sinh hoàn toàn từ schema sẽ khó dùng → **bố cục viết tay theo phần**, còn **lựa chọn, bắt buộc, kiểu** lấy từ `formFieldDescriptors` (một nguồn). Không kiểm ở client: gõ xong (debounce 400 ms) gửi `prepareRuleChange` → lỗi dưới đúng ô theo `path`.
- `expectedVersion`: trang mở ghi `rules_version`; bản nháp tạo với `baseVersion` đó; áp dụng lệch → `RULES_VERSION_CONFLICT` → giữ form, báo "Quy tắc vừa đổi bởi bộ #N", nút "Mở lại bản mới" (không tự gộp).
- Đổi `configuration` = đổi tên đơn vị (slug mới): `validateUnitChange` đã trả lỗi của cả hai khoá; khác biệt hiện Xoá cũ + Thêm mới → nêu rõ "Đổi tên hồ sơ".
- Nhân bản: `/rules/product-types/new?from=<slug>` chép giá trị (bỏ `decision`, xoá `configuration` để Vi nhập), lưu = thêm đơn vị.
- Xoá hồ sơ: cho phép (value `null`), khác biệt + tác động bắt buộc trước khi áp dụng (sản phẩm sẽ về `NO_REFERENCE`).

## Requirements
1. Route `/rules/product-types/[slug]/edit`, `/rules/product-types/new` (`?from=` tuỳ chọn; `?configuration=` cho phase 07). Slug kiểm theo danh sách có thật → 404.
2. Phần form: Chung (cấu hình, nhóm, audit) · Giá (chọn cách tính → khối riêng mỗi cách; giá theo `non_license|license` với ô "trống" có chọn `not-sold|unknown`; gói; title variants; giá MANUAL) · Tên (một trong ba, `pattern_set` chọn từ `shared/naming`) · Mô tả (`cover_inside`) · Ghi chú · Quyết định (người quyết, ngày, nguồn, ghi chú).
3. Component trường chung `fields/`: `text-field`, `number-field`, `enum-select` (lựa chọn từ descriptor), `bool-toggle`, `word-list-editor` (`TextItem` có/không quyết định), `keyed-list-table` (danh sách đối tượng có khoá tự nhiên, thêm/xoá/kéo đổi thứ tự — thứ tự là ngữ nghĩa), `decision-fields`, `field-error` (câu tiếng Việt từ khoá + chép dòng kỹ thuật).
4. `profile-form-model.ts`: giá trị hồ sơ ↔ trạng thái form (thuần, khứ hồi không mất trường; trường không hiển thị giữ nguyên).
5. Nút "Kiểm tra" (đồng bộ) và "Xem thay đổi" (tạo bản nháp → khối duyệt 04: khác biệt, tác động, xác nhận lý do). Nguồn bộ thay đổi `ui` "Sửa tay".
6. Rời trang khi có sửa chưa lưu → hộp xác nhận.
7. Nút "Sửa" / "Nhân bản" trong chi tiết hồ sơ trang `/rules` (1–2 dòng `product-type-row-detail.tsx`).

## Architecture / Data flow
```
page(server): loadAllRules + rules_version + descriptors ─► ProfileEditor(client)
  form state ⇄ profile-form-model ⇄ ProductType value
  debounce ─► POST /api/rules/drafts {unit, value, baseVersion, check:true} ─► lỗi theo path → field-error (không lưu bản nháp)
  "Xem thay đổi" ─► POST drafts (thật) ─► review panel (04) ─► apply(reason) ─► bộ `ui`
```
Cờ `check: true` do phase 02 cung cấp (yêu cầu 8 của 02) — phase này không sửa route.

## Related Code Files
- Tạo: `app/(pages)/rules/product-types/[slug]/edit/page.tsx`, `app/(pages)/rules/product-types/new/page.tsx`, `components/features/rules-edit/fields/{text-field,number-field,enum-select,bool-toggle,word-list-editor,keyed-list-table,decision-fields,field-error}.tsx`, `components/features/rules-edit/profile/{profile-editor,profile-general-section,profile-price-section,price-method-fields,price-pair-field,profile-name-section,profile-description-section}.tsx`, `components/features/rules-edit/profile/{profile-form-model,profile-duplicate}.ts`, `messages/{vi,en}/rulesProfileEdit.json`, `tests/unit/rules-edit-ui/{profile-form-model,profile-duplicate}.test.ts`, `tests/e2e/rules-profile-edit.spec.ts`.
- Sửa: `components/features/rules-reports/product-type-row-detail.tsx` (nút), `tests/e2e/accessibility.spec.ts` (+2 URL).
- Không đụng: `lib/**`, `app/api/**`, `components/features/rules-edit/review/**` (dùng), `components/{ui,shell}/**`.

## Implementation Steps
1. RED unit `profile-form-model`: khứ hồi 72 hồ sơ thật (`rules-seed.json`) form→giá trị == gốc; đổi cách tính giá giữ phần chung; giá trống `not-sold`.
2. RED unit `profile-duplicate` (bỏ `decision`, xoá cấu hình).
3. `fields/**` + `profile/**` tối thiểu → RED E2E: sửa giá → lỗi dưới ô khi gõ chữ; lưu → lịch sử "Sửa tay"; xung đột phiên bản (sửa song song qua API) → câu xung đột; nhân bản → hồ sơ mới; xoá hồ sơ → tác động hiện số sản phẩm về `NO_REFERENCE`.
4. Skill: cổng → dựng → probe (trên bản chép dữ liệu) → §8 → §9.
5. Kiểm §5 + axe.

## Todo List
- [ ] Mô hình form khứ hồi (unit, 72 hồ sơ thật)
- [ ] Component trường chung
- [ ] Form hồ sơ 5 phần + 8 cách tính giá
- [ ] Nhân bản, xoá, đổi tên
- [ ] Khoá phiên bản + câu xung đột
- [ ] E2E + axe + cổng skill

## Success Criteria
- Khứ hồi form 72/72 không mất trường; E2E 5 kịch bản xanh; axe 0 serious/critical ở 2 route.
- Mỗi lỗi hiện dưới đúng ô (path khớp), không lỗi "mồ côi" (lỗi không có ô → khối lỗi chung đầu form).
- File < 200 dòng; `git diff --name-only` không `lib/**`.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | form ⇄ giá trị, nhân bản | Nghiệp vụ chuyển đổi, RED trước |
| E2E | sửa, lỗi theo ô, xung đột, nhân bản, xoá | Luồng thật qua API + worker |
| axe | edit + new, có lỗi | WCAG AA (ô lỗi có `aria-describedby`) |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Form đánh rơi trường ít dùng | M | H | Khứ hồi 72 hồ sơ thật; trường không hiển thị giữ nguyên |
| Đường dẫn lỗi không khớp ô | M | M | Bảng ánh xạ path→ô có test; lỗi không khớp lên khối chung |
| Kiểm mỗi lần gõ tốn | L | L | Debounce; kiểm 1 đơn vị < 300 ms (01) |
| File form vượt 200 dòng | M | L | Tách theo cách tính giá (`price-method-fields`) |

## Rollback
`git revert` commit route; nút ở `/rules` đi cùng. Dữ liệu đã sửa ở lại (hoàn tác ở 08).

## Security Considerations
Giá trị chỉ là dữ liệu quy tắc; server kiểm lại toàn bộ; mẫu tên (regex) chỉ được biên dịch bởi checker như hiện nay — thêm kiểm regex hỏng/ReDoS? Đã có kiểm biên dịch mẫu ở validator (xác nhận khi làm; thiếu thì thêm test RED ở lib, báo chủ phase 01).

## Next Steps
06 dùng `fields/**`; 07 mở `new?configuration=` từ giá trị Odoo mới.

## Kết quả (02/12, chưa commit — worktree `pdp-audit-web-rule-edit-05`, nhánh `rule-edit-phase-05`, nền d081ae2 = phase 01–04)
- **Dựng theo đề xuất đã duyệt** (`phase-05-ui-gate-proposal.md`, 18 dòng ✓, Q1–Q5 theo đề xuất, không chọn mục 3b nào). Hai trang `/rules/product-types/[slug]/edit` và `/new` (`?from=`), nút Sửa / Nhân bản ở chi tiết hồ sơ, nút Thêm hồ sơ ở `/rules`, phần "Sửa hồ sơ sản phẩm" ở `/guide/rules`.
- **Giai đoạn 1 (lib, commit riêng)**: `lib/rules/standard/validate-name-patterns.ts` (mới) biên dịch từng mẫu tên bằng `compilePattern` của checker (`lib/checks/naming/pattern.ts`, đã export, **không đổi gì ở `lib/checks/**`**); mã `NAME_PATTERN_INVALID` (luôn chặn) ở `rule-issue.ts` + `issue-severity.ts`; nối vào `validateRuleSet` nên đường nhập tệp và form sửa đều qua `prepareRuleChange`. Câu vi/en ở `messages/{vi,en}/rule-issues.json`. Đường dẫn lỗi theo ngữ pháp lịch sử: `name.patterns[={mẫu}]` (`]` thoát bằng `\`); mẫu của bộ chung báo một lần ở `shared/naming` (`pattern_sets.<tên>.patterns[={mẫu}]`). Chỉ ngoặc `[` `]` làm hỏng biên dịch (`{name} [Card` → "Unterminated group", `{name} Card]` → "Unmatched ')'"; `(` `)` lẻ được thoát nên hợp lệ). Test `tests/unit/rules/validate-name-patterns.test.ts` (RED trước): `[` lệch, `]` lệch, mẫu hợp lệ, qua `validateUnitChange`, qua `prepareRuleChange` (tệp và một đơn vị), cả 72 hồ sơ seed + bộ mẫu seed biên dịch và qua validator.
- **Mô hình form khứ hồi 72/72** (`profile-form-model`, `price-form-model`, `form-primitives`): `toValue(toForm(v))` bằng `v` từng hồ sơ thật; đổi cách tính giá giữ phần cũ (mỗi trường một ô, `packs` dùng chung peer_mode/pack); tắt audit giữ giá và tên; ba kiểu tên giữ cả ba; chữ gõ vào đi nguyên văn (`12,99` thành 12.99, `abc` thành `"abc"`, "Một giá" để trống thành `""`), client không kiểm giá trị.
- **Ánh xạ lỗi vào ô** (`issue-field-map.ts`): đường dẫn lịch sử (khóa / chỉ số / khóa bản đồ / từ) giải trên **bản giá trị đã gửi** ra mã dòng của form lúc gửi; ô gọi theo "đường dẫn schema" (`price.packs[].size`), đúng chuỗi `formFieldDescriptors` liệt kê; lỗi không có ô lên ô gần nhất phía trên, không có nữa thì vào khối "Lỗi chưa gắn được vào một ô"; lỗi của hồ sơ khác một khối riêng. Test `profile-covers-descriptors` dựng 13 hồ sơ thật (8 cách giá, 3 kiểu tên, đủ mọi danh sách) và đòi mọi đường dẫn của schema có ô (`data-field`); ngoại lệ duy nhất `name.rule` (có lý do).
- **Kiểm khi gõ** (`use-profile-check`): một lần ngay khi mở, 400 ms sau lần gõ cuối, số thứ tự + `AbortController`, giữ kết quả trước, 409 (dừng hẳn, banner "Quy tắc vừa đổi bởi bộ #N" lấy từ `GET /api/rules`), mất mạng + "Kiểm tra lại". Lỗi "thiếu" của ô chưa gõ ở trang thêm ẩn đến lần bấm Xem thay đổi đầu (`profile-visible-issues`).
- **Khối duyệt phase 04 dùng lại, đổi chữ qua `copy`** (F3): `DiffSummary`, `ImpactPanel`, `ConfirmChangeDialog`, `ReasonField` nhận `copy?: ReviewCopy` (`review/review-copy.ts`, mọi trường tùy chọn, mặc định = chữ cũ; test `review-copy.test.ts`: không `copy` ra đúng chữ cũ, có `copy` thì hết chữ "tệp"; test phase 04 giữ nguyên xanh). Đây là thay đổi **duy nhất** trong `review/**`.
- **Thêm trùng mã (F2)**: mã tính bằng `productTypeSlug`; mã trùng chặn ở UI (lỗi dưới ô + chip "Mở hồ sơ đó", không gửi). Lớp hai: trên trang thêm, câu trả lời của server (kiểm hoặc gọi thật) có `diff` "Sửa" thay vì "Thêm" thì coi là trùng, xóa bản nháp. Test hợp đồng với route thật ghi lại việc server **ghi đè** hồ sơ có mã đó khi "thêm".
- **Rời trang** (`use-profile-leave-guard`): bắt `click` liên kết cùng nguồn ở pha capture, `beforeunload`, xóa bản nháp khi rời (`keepalive`). Nút Back của trình duyệt không chặn (3b 13x).
- **Test mới** (unit; mô hình, validator, hook viết RED trước): `rules/validate-name-patterns` (8); `rules-edit-ui/` profile-form-model 13, profile-duplicate 3, profile-slug-guard 4, issue-field-map 11, profile-dirty 3, profile-check-hook 11, profile-leave-guard 16, profile-covers-descriptors 3, profile-editor-flow 12, profile-editor-review 11, profile-api-contract 10 (route thật + worker thật), review-copy 8; `ui/` decision-fields 7, field-error 6, list-row-controls 6; `pages/rules-profile-pages` (trang sửa / thêm render thật, axe jsdom 0, 404, nút ở /rules, loader). E2E `tests/e2e/rules-profile-edit.spec.ts` 5 kịch bản (sửa-lỗi-lưu; xung đột lúc gõ và lúc áp dụng; nhân bản và thêm; xóa; rời trang + axe + 375px) + `support/rules-profile-page.ts`; `accessibility.spec.ts` thêm 2 URL.
- **Cổng**: `typecheck` sạch; `lint` sạch; `i18n:scan` trên `components/features/{rules-edit,rules-reports,guide}` + `app/(pages)/rules` sạch; `npm test` 322 file xanh / 4 947 test (3 file, 15 test bỏ qua sẵn có; nền phase 04: 305 / 4 807); `npm run build` xanh (có hai route mới); E2E `rules-profile-edit` + `rules-import*` + `rules-browser` + `accessibility` + `guide-screens` 58 xanh; E2E đủ `npm run test:e2e` **76 xanh** (69 cũ + 5 mới + 2 axe), DB E2E riêng, `E2E_PYTHON_DB` = golden copy. `git diff --name-only` ngoài giai đoạn 1: không có `lib/**`, `app/api/**`, `worker/**`, `scripts/**`, `components/{ui,shell,data-table,status,jobs,media}/**`, `components/features/shared/**`.
- **Lệch so với đề xuất / phase file** (có lý do): (1) `postRuleUnit` / `checkRuleUnit` / `getLastChange` nằm ở `profile/profile-rules-api.ts`, không ở `review/draft-api-client.ts` (trong `review/**` chỉ được đổi prop `copy`); hệ quả: ~15 dòng bọc `fetch` lặp lại (nợ DRY, gộp khi có trang thứ ba); (2) thêm file ngoài danh sách §5: `form-primitives.ts`, `profile-field-info.ts`, `profile-visible-issues.ts`, `use-profile-review.ts`, `profile-rules-api.ts`, `review/review-copy.ts`, `price-fields-maps.tsx` (variants, by_variant_keyword, wreath); (3) **khóa lặp trong bản đồ** (`variants`, `by_variant_keyword`) do client báo ("Khóa này đã có ở dòng khác") và khóa nút Xem thay đổi: JSON object không mang được hai khóa nên server không thấy; đây (cùng kiểm mã trùng) là chỗ duy nhất client tự quyết hợp lệ; (4) gợi ý "Phần này đã đổi, quyết định vẫn là của lần trước" chỉ ở 4 phần + hồ sơ, không từng dòng; (5) "Xem thay đổi lại" ở khối tác động = bỏ bản nháp và gửi lại thay đổi (không có route tính lại); (6) `guide.screens.rulesProductTypes` thêm "Sửa, Nhân bản" **không in đậm** (bản đồ màn ở /guide biến mọi `<b>` thành link; E2E `guide-screens` bắt được), chữ đậm nằm ở `workflow.side.rules` và phần guide mới; (7) xung đột E2E không hoàn tác bằng undo được (bộ thay đổi sau chạm cùng đơn vị thì `UNDO_BLOCKED`, kể cả bộ undo): kịch bản trả nhóm về bằng một thay đổi "người khác" ngược lại; `undoChangeSet` (support phase 04) giờ in thân phản hồi khi lỗi; (8) `rules-profile-edit.json` đã được đăng ký trong `messages/*/index.ts` từ phase 04 (file `{}`) nên không sửa index; (9) `rules.description` đổi chữ theo đề xuất §4 nên test `rules-import-page.test.ts` (ghim chữ cũ) sửa một dòng.
- **Không làm** (đã duyệt): `?configuration=` (phase 07), nút Kiểm tra thường trực, mọi mục 3b.
- **Chưa thấy bằng mắt** (không có trình duyệt MCP): xem 375/768/1280/1920, vi + `NEXT_LOCALE=en`, trên bản chép dữ liệu: hồ sơ `bouquet`, `ornament-card`, `wreaths`, `nesting-card`, `little-blooms`, `gift-tag`, `advent-calendar`, `bouquet-and-card-bundle` (14 bundle), `bouquet-and-sentiment-card`, `assorted-pack`, `not-applicable`; trạng thái nhiều lỗi, xung đột, khối duyệt, hộp xác nhận, Xong, trang thêm trống / nhân bản. Đã kiểm bằng E2E: không cuộn ngang ở 375px (bundle, `loooooong-and-sentiment-card`, bouquet, trang nhân bản bundle), axe 0 serious/critical ở sửa (đầu, có lỗi, khối duyệt, hộp áp dụng) và thêm. Đổi thứ tự dòng (Lên/Xuống, focus ở yên) chỉ kiểm bằng jsdom, E2E chưa bấm.
- **Sửa theo review (02/12, chưa commit)** (`plans/reports/reviewer-261202-rule-edit-phase-05.md`):
  - **W1** đổi tên hồ sơ: `profile-editor.tsx` thêm `product-types/<mã mới>` vào `ownUnits` khi trạng thái mã là `renamed` (server kiểm hồ sơ đổi tên dưới khóa mới), nên lỗi vào đúng ô thay vì khối "Liên quan tới hồ sơ khác". Test `profile-editor-flow` "a renamed profile": câu trả lời có lỗi ở đơn vị mới và cũ → mỗi lỗi dưới ô của nó, `aria-invalid`, không có khối "khác"/"mồ côi", dòng trạng thái "Có 2 lỗi cần sửa."
  - **W2** mã dòng: **xác nhận có lỗi** bằng thăm dò `next start` (chỉ GET): HTML do server dựng có `data-rid` r1, r29, r57… (bộ đếm module của server chạy tiếp qua các request), còn state của trình duyệt đếm lại từ r1, nên tra `[data-rid]` để trả focus không thấy dòng ban đầu (E2E Down vẫn qua do React tình cờ chuyển nút khác). Sửa: dòng có sẵn của hồ sơ đánh số theo vị trí `i0, i1, …` (cùng ở server và trình duyệt), dòng người dùng thêm `n1, n2, …` (`form-primitives.ts`). Test: `profile-form-model` (mã ổn định giữa các lần dựng, dòng thêm không trùng); E2E `reorder-focus` (chỉ đọc, tải trang 3 lần: `li[data-rid]` của danh sách bundle là `i0,i1,i2` mọi lần; bấm Xuống giữ focus ở nút vừa bấm, đã đổi dòng; bấm tiếp được).
  - **W4** `recheck` (`use-profile-review.ts`): nếu lần gửi mới không tới được khối duyệt thì quay về `edit` (không còn khối duyệt của bản nháp đã hủy). Test `profile-editor-review` "Review the changes again" (lỗi → form về, có `aria-invalid`, không còn nút Áp dụng; tới được khối duyệt → hiện bản nháp mới, bản cũ bị xóa).
  - **S2** `list.addLabel` en = "Add row to {list}" (chứa chữ nhìn thấy "Add row"); test vi và en trong `list-row-controls.test.ts`. **S4** `readNumber('1,234')` là chữ (dấu phẩy + đúng 3 chữ số = dấu ngăn nghìn, server từ chối), `12,99`, `1,2345` vẫn là số; test trong `profile-form-model`.
  - **W3 ĐÃ XỬ LÝ (người dùng chốt: tối đa 3)**: mã mới `NAME_PATTERN_TOO_COMPLEX` (luôn chặn; `rule-issue.ts`, `issue-severity.ts`) trong `lib/rules/standard/validate-name-patterns.ts`: mẫu có hơn 3 `{name}` + `{recipient}` (kể cả trong phần tùy chọn `[ … ]`; `{n}` không tính) bị chặn, áp cho mẫu riêng của hồ sơ và mọi bộ mẫu chung (báo một lần ở `shared/naming`), nên nhập tệp và form sửa đều qua `prepareRuleChange`. Hằng `MAX_FREE_PARTS = 3` xuất ra. Câu vi/en ở `messages/{vi,en}/rule-issues.json` (nói rõ tối đa 3 và việc kiểm tên có thể chậm rất nhiều; không dùng `{…}` trong chuỗi vì ICU). Test (RED trước, `validate-name-patterns.test.ts`): 3 chỗ qua, 4 chỗ bị chặn, token trong `[ … ]` có tính, bộ mẫu chung, qua `validateUnitChange` + `prepareRuleChange` (một đơn vị và tệp), cả 72 hồ sơ + bộ mẫu seed vẫn qua (tối đa 2). Hiển thị ở form: đường dẫn lỗi là `name.patterns[={mẫu}]` như lỗi mẫu cũ nên vào đúng dòng, **không cần sửa ánh xạ**; test hợp đồng route thật + `locateIssuePath` (`profile-api-contract`) chứng minh lỗi rơi đúng dòng mẫu. Không đụng `lib/checks/**`. Cổng: typecheck, lint, i18n:scan sạch; `npm test` 322 file xanh / **4 960** test (15 bỏ qua); build xanh; E2E `rules-import*` + `rules-profile-edit` 10 xanh.
  - (Số đo trước khi quyết) trong 51 mẫu tên của seed (37 hồ sơ có mẫu riêng + các bộ mẫu chung; 72 hồ sơ) số `{name}` + `{recipient}` lớn nhất là **2**, ở 2 mẫu: hồ sơ `Petal Pressed Notecards`: `Petal Pressed™ {name} Notecards - {name} (Assorted 12-Pack)`, và bộ mẫu chung `sentiment`: `{name} Sentiment Set[ for {recipient}]`. Phân bố: 1 phần = 49 mẫu, 2 phần = 2 mẫu, không mẫu nào ≥ 3. Chưa cài ngưỡng; chờ quyết định của người dùng (đo của reviewer: 5 phần ≈ 1,2 s, 6 phần ≈ 20 s cho một tiêu đề không khớp).
  - Cổng lại: `typecheck` sạch; `lint` sạch; `i18n:scan` sạch; `npm test` 322 file xanh / **4 954** test (3 file, 15 bỏ qua; trước 4 947); `npm run build` xanh; E2E `rules-profile-edit` **6 xanh**. `lib/**` vẫn đúng 3 file giai đoạn 1 sửa + `validate-name-patterns.ts` mới.
- **Ghi nhận**: (a) **Không đọc được `node_modules/next/dist/docs`** (hook chặn mẫu "dist" cho cả Bash và Read; không sửa `.tkmignore`): chỉ dùng `useRouter()` (đẩy trang, làm mới), `notFound` (đã dùng nơi khác trong repo) và bắt click ở pha capture; chưa xác nhận Next 16 có API chặn điều hướng chính thức (`AGENTS.md`); (b) kiểm "mã trùng" của UI dựa vào danh sách mã server gửi lúc mở trang: hồ sơ người khác thêm giữa chừng chỉ chặn được bằng khóa phiên bản (409) hoặc lớp hai trên câu trả lời; (c) kiểm khi gõ chạy `validateUnitChange` toàn bộ quy tắc mỗi lần dừng gõ (phase 01 đo < 300 ms); (d) `RULE_WITHOUT_DECISION` (info) không hiện ở form; cảnh báo sau ngày chuyển vẫn hiện ở `/rules`.
