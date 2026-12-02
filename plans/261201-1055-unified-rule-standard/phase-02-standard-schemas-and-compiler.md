# Phase 02 — Khảo sát hình dạng, schema hồ sơ + tham số chung, bộ biên dịch

## Context Links
- Schema cũ (giữ mãi, là hợp đồng với checker): `lib/rules/schemas-{price,naming,description,config}.ts`
- `lib/rules/load-rule-file.ts` (YAML 1.2 core, `pythonize`, cache, deep-freeze), `lib/checks/context.ts#loadCheckRules` (`'old_sku_max' in desc`)

## Overview
Priority P2 · pending · 10h. Phase đầu tiên (01 và 03 cần kiểu của nó). Khảo sát MỌI hình dạng khoá/giá trị thật (red-team C1) TRƯỚC khi viết schema; rồi schema mới + `compileStandardRules(standard) → LegacyRuleFiles` (6 object như loader cũ). Chưa nối runtime. JSON Schema cho editor: hoãn (follow-up sau cutover).

## Khảo sát hình dạng (đo 01/12 trên `rules/*.yaml`, `config/{settings,recipient_aliases}.yaml`)
| File | Hình dạng / giá trị | Số | Trường mới |
|---|---|---|---|
| retail | `prices+single_item` / `prices` / `prices+title_variants` / `prices+single_item+title_variants` / `manual_prices+prices+title_variants` | 13/18/3/1/1 | `method: fixed` (+ `single_item`, `title_variants`, `manual_prices`) |
| retail | `variants` | 5 | `method: variants` |
| retail | `method: wreath_age + variants` | 2 | `method: wreath_age` + `variants{new,old}` |
| retail | `method: nesting + allowed` | 1 | `method: nesting` |
| retail | `method: mode` / `mode + fixed_by_pack_size` | 2/1 | `method: peer_mode` (+ `fixed_by_pack_size[]`) |
| retail | `by_pack_size` / `by_variant_keyword` | 5/2 | `method: by_pack_size` / `by_variant_keyword` |
| retail | `method: pack` / `method: skip` | 12/6 | `pack` (+ `packs[]`) / `audited: false` |
| retail giá | int; `null` (license 24, variants 11, by_pack_size 7, by_variant_keyword 2, title_variants 5, non_license 1); `{old,new}` 1; **vắng** `license` 1 (Little Blooms fixed_by_pack_size) | – | số, `{old,new}`, `not-sold`/`unknown`, vắng giữ vắng |
| retail | `title_edge_cases[{keyword,status,reason}]` 2; anchor `&advent` 1 | – | `shared/title-keywords.yaml`; giá chép 2 lần + note |
| naming | `patterns` / `note+patterns` / `rule: pass_all` / `rule: skip` | 64/1/1/6 | `name.patterns|pattern_set`, `name.note`, `name.rule: pass_all`; skip ← `audited:false` |
| naming | anchors `&sentiment`(16) `&pack`(9) `&bundle`(3), 25 alias; `trademarks`, `spellcheck_whitelist`(174), `capitalization_whitelist` | – | `shared/naming.yaml` `pattern_sets` (tên = anchor), `trademarks` (danh sách có khoá, giữ thứ tự — review phase 02: thứ tự vào câu báo lỗi); `shared/recipients` cũng là danh sách có khoá `recipients[recipient=…]`; map chỉ còn ở `pattern_sets`, `variants`, `by_variant_keyword` (thứ tự không ngữ nghĩa, chặn khoá rỗng/khoá dạng số), `capitalization_whitelist`; `shared/spelling.yaml` `brand_words` |
| bundle | `packs` 12 (+`subtype` 3); `card_bouquet_bundles` 14; license null 23, non_license null 3 | – | `price.packs[]` trong hồ sơ; `card_bouquet_bundles[]` trong hồ sơ `bouquet-and-card-bundle` |
| description | `min_paragraph_words`; 4 danh sách (5/1/1/0); `spell_whitelist`(103); **không** có `old_sku_max` | – | `shared/thresholds.yaml`; `description.cover_inside`; `shared/spelling.yaml description_words`; giữ vắng `old_sku_max` |
| settings | `old_sku_max`, `wreath_new_min` | 2 | `shared/thresholds.yaml` |
| recipient_aliases | `language_prefixes`, `recipients` (62, không có null) | – | `shared/recipients.yaml` (schema vẫn cho null như cũ) |
| Unicode | `™ ® – → × í ñ é …` + tiếng Việt trong comment; không CRLF | – | emitter phải quote đúng `™®`, `{n}-Pack`, `12_day` |
Không có tổ hợp nào ngoài bảng; bộ nhập (phase 04) báo lỗi khi gặp tổ hợp mới.

## Key Insights
- Hình dạng giá cũ lẫn lộn → mới: một `price.method` bắt buộc (discriminated union), mỗi method nhận đúng trường của nó theo bảng.
- Khoá số nguyên (`by_pack_size`, `fixed_by_pack_size`, `manual_prices`) → danh sách `{size|price,…}` có thứ tự; biên dịch về `Map<number,…>` đúng thứ tự; với các khoá giá này, danh sách rỗng → bỏ khoá (dữ liệu thật không có map rỗng). Danh sách mô tả theo quy tắc riêng bên dưới.
- `null` → token `not-sold` | `unknown`; cả hai biên dịch thành `null`. Khoá vắng giữ vắng; không bao giờ ghi `undefined`.
- 6 cấu hình không audit: `audited: false`, không mục giá/tên; biên dịch sinh `{method: skip}` + `{rule: skip}`.
- Hai danh sách chính tả giữ tách (gộp = đổi hành vi N5).
- `description.cover_inside` → 4 danh sách cũ. Biên dịch **luôn sinh đủ 4 danh sách**, rỗng là `[]` (file cũ có `cover_inside_extra: []`, cổng dùng `toStrictEqual`):

| `cover_inside` | Danh sách cũ |
|---|---|
| `auto` (mặc định; code tự xét "thẻ đơn") | không nằm danh sách nào |
| `exempt` / `old_exempt` / `front` / `required` | `cover_inside_exempt` / `cover_inside_old_exempt` / `front_required` / `cover_inside_extra` |

## Requirements
- Nơi lưu (quyết định 2026-12-01): hồ sơ và tham số chung nằm trong **DB của app** (phase 03), không có file YAML hồ sơ; catalog là định nghĩa trong repo `rules/catalog/*` (01). Phase này chỉ định nghĩa mô hình + biên dịch.
- `slug` (NFD bỏ dấu, **không** NFKD — `™`/`®` thành dấu phân cách; 72 slug thật ghim trong test): thường hoá, `&`→`and`, bỏ ký tự khác chữ/số, gộp `-` (khoá đơn vị `product-types/<slug>`, cột `slug` UNIQUE ở phase 03). Thứ tự hồ sơ khi biên dịch = slug theo code unit (`comparePyStr`), không theo locale.
- Hồ sơ: `configuration`, `group` (`card|sentiment-set|floral|sized|pack-bundle|not-audited|ungrouped`), `audited`, `price?`, `name?` (`patterns[] | pattern_set`, hoặc `rule: pass_all`; `note?`), `description?` (`cover_inside: auto|exempt|old_exempt|front|required`), `notes?`, `decision?`.
- **`decision?` (dạng chung `{decided_by, decided_on, source, note?}` ở `lib/rules/decision-schema.ts`, **phase này sở hữu** cùng `lib/rules/rule-issue.ts` — `RuleIssue {severity, code, unit, path, message}` + `formatIssue()` → `product-types/lovepop-card › price.prices.non_license: <message>`; phase 01 dùng lại) có ở mọi đơn vị và mục sửa được**: hồ sơ; mỗi mục giá (`prices`, từng `variants.*`, từng phần tử `by_pack_size`/`fixed_by_pack_size`/`manual_prices`/`title_variants`/`packs`/`card_bouquet_bundles`, `allowed`); mỗi mục danh sách chung (`title_edge_cases`, `trademarks`, `recipients`, từ trong whitelist). Danh sách chữ (whitelist, `language_prefixes`) nhận chuỗi **hoặc** `{value, decision}` để không phình 277 dòng; biên dịch bỏ `decision` nên checker không thấy. Một quyết định = quyết định gần nhất; lịch sử đầy đủ để cho plan DB sau.
- **Đơn vị sửa được** (khớp 1:1 với một bản ghi/dòng DB sau này): mỗi hồ sơ (`product-types/<slug>`), mỗi nhóm tham số chung (`shared/<tên>`), mỗi quy tắc catalog (`catalog/<ID>`, định nghĩa trong repo). Mỗi đơn vị có hàm parse riêng không đụng file: `parseProductType(raw)`, `parseSharedUnit(name, raw)` → `{value} | {issues: RuleIssue[]}` với `path` trong đơn vị (zod issue path → chuỗi).
- Bộ biên dịch thuần, deep-freeze; kết quả được **parse lại bằng schema cũ** (`RetailPricesFile`, `BundlePricesFile`, `NamingRulesFile`, `DescriptionRulesFile`, `SettingsFile`, `RecipientAliasesFile`) để hình dạng checker không nhận bị bắt ngay tại nguồn.

## Architecture — ví dụ (mô hình)
```yaml
# Hồ sơ "Lovepop Card" trong mô hình (viết dạng YAML cho dễ đọc; lưu thật là một dòng `rule_product_types`, phase 03)
configuration: Lovepop Card
group: card
audited: true
price:
  method: fixed
  single_item: true
  prices: { non_license: 13, license: 15 }
  title_variants:
    - keyword: Gilded Gold
      name: Gilded Gold
      prices: { non_license: 15, license: unknown }
      decision: { decided_by: Vi, decided_on: 2026-11-12, source: chat, note: "Bản nâng cấp, giá = giá site hiện tại" }
name: { patterns: ["{name} Pop-Up Card"] }
description: { cover_inside: old_exempt }
decision: { decided_by: Python tool, source: "Port 1:1 từ Python" }
```
```yaml
# product-types/plushpop-card (khoá đơn vị)
price: { method: variants, variants: { standard: { non_license: 19, license: 21 }, removable: { non_license: 24, license: unknown } } }
# product-types/nesting-card
price: { method: nesting, allowed: { non_license: [19, 24], license: 24 } }
# product-types/lovepop-card-pack
price: { method: pack, packs: [ { name: Pop-Up Card 3-Pack, size: 3, non_license: 34, license: 41 } ] }
name: { pattern_set: pack }
# product-types/little-blooms  (so giá phổ biến cùng nhóm)
price: { method: peer_mode, fixed_by_pack_size: [ { size: 5, non_license: 20 } ], packs: [ { name: Little Blooms (Notecard 5-Pack), size: 5, non_license: 20, license: unknown } ] }
# product-types/assorted-pack
name: { rule: pass_all }
# product-types/loooooong-card
name: { patterns: ["{name} Loooooong Card™ (Expands to 2 feet)", "{name} Loooooong Card™ (Expands to 18 inches)"], note: "Which size is correct depends on the product image; accept either." }
```
```yaml
# shared/thresholds (một dòng `rule_shared`)
old_sku_max: 5000
wreath_new_min: 5000
min_paragraph_words: 12
```
Luồng: phase này **không đọc file**. `StandardRuleData = { productTypes: ProductType[], shared: SharedParams }` (dữ liệu đã parse) → `compileStandardRules(data)` → 6 object cũ. Đọc/ghi DB ở phase 03, nhập từ bản sao Python ở phase 04; catalog ghép ở `loadAllRules` (phase 06), thứ tự là 02 → (01 ∥ 03).

## Phạm vi thêm 2026-12-01
**A. Phiên bản cấu trúc quy tắc (schema version) — phần thuần.**
- Mỗi loại đơn vị (`product-type` và từng nhóm `shared/*`: `thresholds`, `title-keywords`, `naming`, `spelling`, `recipients`, `odoo-columns`, `seasons`, `collection-children`) có `CURRENT_SCHEMA_VERSION` (bắt đầu = 1) trong `lib/rules/schema-upgrades/rule-schema-versions.ts`.
- Bước nâng cấp: `{ kind, from: n, to: n + 1, upgrade(payload): payload }`, khai báo theo thứ tự trong `lib/rules/schema-upgrades/rule-upgrade-steps.ts` (hôm nay **rỗng**; danh sách được truyền vào hàm nên test dùng được bước giả). Bước luôn **theo từng loại đơn vị**: muốn tách/gộp đơn vị thì tạo loại đơn vị mới + đổi bộ nhập (ghi ở dev-setup, phase 08). Hàm thuần `upgradePayload(kind, version, payload, steps)` ở `lib/rules/schema-upgrades/upgrade-rule-payload.ts` → { version, payload } | issue`: chạy lần lượt từ `version` tới hiện hành, parse kết quả bằng schema zod hiện hành; `version` > hiện hành → `RULE_SCHEMA_TOO_NEW`; thiếu bước (khoảng trống, không phải số nguyên, < 1) → `RULE_SCHEMA_UNKNOWN`.
- Test (`rule-schema-upgrade.test.ts`): bước giả v1→v2 (đổi tên một trường) nâng đúng; chạy lại trên kết quả v2 → không đổi (idempotent); v3 khi hiện hành là 2 → `RULE_SCHEMA_TOO_NEW`; thiếu bước → `RULE_SCHEMA_UNKNOWN`; danh sách bước thật: mỗi `from` liên tiếp, không trùng (test bảo vệ cho bước tương lai).

**B. Bảng cột Odoo là một đơn vị quy tắc.** `shared/odoo-columns` = `{ columns: [{ field, header, note? }] (giữ thứ tự), notes?: string[], decision? }`. Mục `resolution` của file (7 câu mô tả, app không đọc: `loadOdooColumns()` chỉ trả `.columns`, `rule-sets.ts:40`) chỉ giữ thành `notes` để đọc, **không** biên dịch, không vào cổng (review phạm vi thêm S1). Biên dịch ra đúng `Record<string,string>` mà `loadOdooColumns()` trả hôm nay (thứ tự khoá giữ nguyên). Mức chặn của trường thiếu theo Python 1:1 (phase 05).

**C. Mùa vụ và bubble nhập tay vào mô hình** (chủ dự án 2026-12-01; trước đây là `config/seasons.yaml`, `config/collection_children.yaml` ngoài CSDL).
- `shared/seasons` = `{ lookahead_days?, membership_max_age_hours?, calendar_max_age_days?, occasions: [{ occasion, google?, hebcal?, nager_sg?, fixed?, range?, rule?, keywords?, exclude_keywords? (giữ phân biệt `null` và vắng), decision? }], excluded?: [{ value, decision? } | chuỗi], decision? }`. `occasions` là danh sách có thứ tự (khoá tự nhiên `occasions[occasion=Mother’s Day]`, giữ dấu nháy cong của Odoo).
- `shared/collection-children` = `{ parents: [{ parent, children: [{ handle, label?, decision? }] | null }], decision? }` (giữ `null` của file; khoá `parents[parent=pop-up-christmas-cards].children[handle=…]`).
- Biên dịch ra **đúng** `SeasonsFile` và `CollectionChildrenFile` của `lib/rules/schemas-config.ts` hôm nay (thứ tự khoá `occasions` và `parents` giữ nguyên vì regex từ khoá và thứ tự bubble phụ thuộc thứ tự); parse lại bằng hai schema đó như 6 phần kia.
- Danh sách chữ trong các đơn vị này (`keywords`, `exclude_keywords`, `excluded`, `google`, `hebcal`, `nager_sg`) và các whitelist: phần tử là chuỗi **hoặc** `{value, decision}`; đường dẫn lịch sử theo giá trị (phase 03).
- Fixture: một dịp có `exclude_keywords: null`, một dịp `range` qua năm mới, một parent `null`, một bubble không có `label`, một bubble `label: null` (giữ phân biệt, `schemas-config.ts:40`).

## Related Code Files
- Tạo: `lib/rules/{rule-issue,decision-schema}.ts` (+ test), `lib/rules/standard/{schemas-product-type,schemas-product-type-price,schemas-shared,price-token,product-type-slug,parse-standard-units,compile-price-rules,compile-naming-rules,compile-description-and-shared,compile-standard-rules}.ts`; `lib/rules/schema-upgrades/{rule-schema-versions,rule-upgrade-steps,upgrade-rule-payload}.ts`; `tests/unit/rules/standard-schemas.test.ts`, `standard-compile.test.ts`, `rule-schema-upgrade.test.ts`; fixture `tests/fixtures/rules-standard/minimal/**` (mỗi dòng bảng khảo sát một ca, gồm `pass_all`, `note`, khoá vắng, `{old,new}`, 5 giá trị `cover_inside` và `cover_inside_extra: []`).

## Implementation Steps
1. Chạy lại khảo sát (script tạm trong scratchpad), đối chiếu bảng; lệch → cập nhật bảng trước. 2. Schema + token + slug + `decision?` ở mọi mục + parse theo đơn vị (lỗi có `unit` + `path`). 3. Bộ biên dịch + parse lại bằng schema cũ. 4. Test fixture.

## Todo List
- [ ] Đối chiếu khảo sát
- [ ] Schema giá/hồ sơ/shared + slug
- [ ] Biên dịch + parse lại bằng schema cũ
- [ ] Test fixture đủ dòng bảng

## Success Criteria
`npm run typecheck && npm run lint` sạch; `npx vitest run --config vitest.required.ts tests/unit/rules/standard- tests/unit/rules/rule-schema-upgrade` xanh; mỗi dòng bảng khảo sát có ≥1 ca test; file < 200 dòng.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Union quá chặt, thiếu tổ hợp thật | L | M | Bảng khảo sát làm trước; bộ nhập (04) báo lỗi tổ hợp mới |
| Biên dịch ra hình dạng checker không nhận | L | H | Parse lại bằng schema cũ trong test và trong cổng |

## Rollback
Xoá file mới; runtime chưa dùng.

## Security Considerations
Không I/O.

## Next Steps
Phase 03 lưu mô hình vào DB; phase 04 nhập dữ liệu thật.
