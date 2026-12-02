# Phase 01 — Lược đồ JSON có phiên bản, quy trình kiểm chung, câu lỗi tiếng Việt

## Context Links
- Định dạng tệp: `pdp-audit-web/lib/rules/rule-file/{rule-file-format,read-rule-file,write-rule-file}.ts` (quy tắc phase 04)
- Schema đơn vị: `lib/rules/standard/{schemas-product-type,schemas-product-type-price,schemas-shared,schemas-map-key}.ts`, `lib/rules/decision-schema.ts`
- Kiểm: `lib/rules/standard/{validate-unit-change,validate-standard-rules,validate-references,validate-shared-units,validate-price-entries,issue-severity}.ts`, `lib/rules/import/validate-before-write.ts`
- Lỗi: `lib/rules/rule-issue.ts` (`ruleIssuesFromZod`, `formatIssue`), `lib/rules/history/{keyed-issue-path,rule-path,rule-value-diff}.ts`
- Phiên bản: `lib/rules/schema-upgrades/{rule-schema-versions,rule-upgrade-steps,upgrade-rule-payload}.ts`
- i18n: `plans/261201-1739-i18n-vietnamese-english/plan.md`, `pdp-audit-web/docs/i18n.md`

## Overview
Priority P1 (nền của mọi phase) · 10h · completed 02/12 (`7814c49`). Chỉ lib + messages + test, không route, không `.tsx`. RED trước.

## Key Insights
- Đã có gần đủ: `readRuleFile` kiểm định dạng, `format_version` mới hơn → `RULE_FILE_FORMAT_TOO_NEW`, `schema_version` cũ → `upgradePayload`, mới hơn → `RULE_SCHEMA_TOO_NEW`; `validateUnitChange` kiểm một đơn vị trên bản sao mô hình; `validateRuleSet` kiểm chéo (tham chiếu mã catalog, khoá chung, `pattern_set`, cột Odoo, trùng, pack thừa). Thiếu: **một cửa vào** cho cả tệp lẫn sửa tay, hợp nhất `partial`/`full`, khác biệt theo đơn vị, câu tiếng Việt, JSON Schema.
- zod 4.6 có `z.toJSONSchema`; schema chuẩn dùng `strictObject` (→ `additionalProperties:false`), `discriminatedUnion('method')` (→ `oneOf`), `enum`. `superRefine` (đúng một trong `patterns|pattern_set|rule`, hồ sơ không audit không có giá/tên, slug cần chữ/số) và `MapKey.refine` không ra JSON Schema → ghi vào `x-rules` mô tả thủ công **sinh từ danh sách mã** (không chép câu).
- Schema cũ `lib/rules/schemas-*.ts` có `preprocess`/`z.map` nhưng không thuộc tệp → không đưa vào.
- Câu hiện là tiếng Anh, sinh từ zod. View model đã theo nguyên tắc "lib trả khoá, UI dịch" (`rule-issue-view.ts`) → giữ: lib trả `{key, params}`, câu nằm ở `messages/{vi,en}/ruleIssues.json`.
- Đường dẫn lỗi dùng ngữ pháp `rule-path.ts` (`price.prices.non_license`, `occasions[occasion=Easter].range`). Ví dụ người dùng `price.prices[2]` → thêm **vị trí trong tệp** (`units[17].value.price…`, chỉ số thật) cho dòng kỹ thuật; hiển thị chính vẫn `product-types/lovepop-card › price.prices.non_license`.

## Requirements
**Chức năng**
1. `ruleFileJsonSchema()` → JSON Schema 2020-12: đầu tệp (`format` const, `format_version` const, `scope`, `exported_at`, `rules_version`, `units[]`), mỗi phần tử `oneOf` theo `kind` với `schema_version` const = `CURRENT_SCHEMA_VERSION[kind]`, `value` = schema đơn vị. `$id` chứa `format_version` + tổng phiên bản; `x-rules`: danh sách ràng buộc không biểu diễn được (mã lỗi). Ổn định từng byte (test ảnh chụp).
2. `prepareRuleChange(base, change)` — một quy trình cho mọi nguồn:
   - `change`: `{ kind: 'file', text, fileName }` | `{ kind: 'unit', unit, value }` (value `null` = xoá hồ sơ) | `{ kind: 'units', units: {unit, value}[] }` (hoàn tác, tạo từ Odoo).
   - Bước: (a) cấu trúc + phiên bản (`readRuleFile` / `parseProductType` / `parseSharedUnit`); (b) giá trị cho phép (enum trong zod); (c) hợp nhất vào bản sao mô hình (`full`: đơn vị vắng = xoá; `partial`: giữ); (d) kiểm cả bộ `validateRuleSet` với catalog repo, `sourceOfTruth: 'app'`; (e) tham chiếu + kiểm chéo nằm trong (d) (`validateUnitChange` lọc theo đơn vị cho sửa tay; tệp lấy toàn bộ).
   - Trả `{ candidate: StandardRuleData | null, blocking: RuleIssue[], warnings: RuleIssue[], diff: UnitDiff[] }`. Tất cả hoặc không: một lỗi chặn → `candidate` vẫn trả để xem khác biệt, nhưng cờ `canApply=false`.
3. `diffRuleModels(before, after)` → theo đơn vị: `added | changed | removed`, mỗi lá `{path, old, new}` (dùng `unitChanges`/`diffRuleValues`, không viết lại).
4. `issueLocation(issue, fileUnits?)` → `{ display: 'unit › path', filePointer: 'units[i].value.<path chỉ số>' | null, technical: formatIssue(issue) }`.
5. `RuleIssue.detail?` (tuỳ chọn, chỉ thêm): `ruleIssuesFromZod` điền `{ zodCode, expected?, received?, keys?, allowed? }`. Không đổi `message`, `path`, `code` hiện có (test cũ giữ nguyên).
6. `issueSentenceKey(issue)` → `{ key: 'ruleIssues.<CODE>' | 'ruleIssues.zod.<zodCode>', params }`; có khoá cho **mọi** mã xuất từ `lib/rules/**` (test quét `export const [A-Z_]+ = '...'`) và mọi `zodCode` dùng tới.
7. `formFieldDescriptors(kind)` → từ JSON Schema: mỗi trường `{path, type, required, enum?, min?, itemsKey?}` để phase 05/06 dựng form và điền lựa chọn; không lô-gic kiểm ở client.
8. Tạo sẵn 6 namespace messages (rỗng trừ `ruleIssues`) + 1 dòng/namespace trong `messages/{vi,en}/index.ts` → các phase sau không giẫm `index.ts`.
9. Guard `tests/unit/rules-edit/no-forbidden-words.test.ts`: không chuỗi `/python|1:1/i` trong 6 namespace của plan (vi + en) và `rules/examples/**` (khi có).

**Phi chức năng**: thuần, không đọc DB/file (trừ catalog repo qua tham số); mỗi file < 200 dòng; 72 hồ sơ kiểm < 300 ms.

## Architecture / Data flow
```
tệp JSON ─┐                     ┌─ readRuleFile (định dạng, phiên bản, nâng cấp, parse) ─┐
sửa 1 ô ──┼─ prepareRuleChange ─┼─ parseProductType / parseSharedUnit ─────────────────┼─ merge vào bản sao mô hình
hoàn tác ─┘                     └───────────────────────────────────────────────────────┘          │
                                     validateRuleSet(catalog, candidate, app) → blocking / warnings ◄┘
                                     diffRuleModels(base, candidate) → UnitDiff[]
                                     issueSentenceKey + issueLocation → UI (khoá + dòng kỹ thuật)
zod schema đơn vị ── z.toJSONSchema ──► ruleFileJsonSchema ──► /api/rules/schema (02), form (05/06), hướng dẫn (09)
```

## Related Code Files
- Tạo: `lib/rules/edit/{rule-file-json-schema,prepare-rule-change,merge-rule-file,rule-change-diff,issue-location,issue-sentence-keys,form-field-descriptors}.ts`; `messages/{vi,en}/{ruleIssues,rulesEdit,rulesProfileEdit,rulesSharedEdit,rulesOdooNotes,guideRuleFile}.json`; `tests/unit/rules-edit/{rule-file-json-schema,prepare-rule-change-file,prepare-rule-change-unit,merge-rule-file,rule-change-diff,issue-location,issue-sentence-coverage,form-field-descriptors,no-forbidden-words}.test.ts`; `tests/unit/rules-edit/__snapshots__/rule-file-json-schema.json`.
- Sửa: `lib/rules/rule-issue.ts` (`detail` + điền trong `ruleIssuesFromZod`), `messages/{vi,en}/index.ts` (+6 dòng), `vitest.required.ts` (+ glob `tests/unit/rules-edit/**` nếu chưa khớp).
- Không đụng: `lib/rules/{standard,history,schema-upgrades,rule-file}/**` (chỉ gọi), `lib/checks/**`, `app/**`, `components/**`.

## Implementation Steps
1. RED: test schema ảnh chụp + 3 tệp thật (`rules-seed.json` hợp lệ theo JSON Schema bằng validator nhỏ trong test — dùng `z.fromJSONSchema` nếu có, không thêm thư viện; nếu không, chỉ ảnh chụp + so khoá với `SHARED_UNIT_SCHEMAS`).
2. `rule-file-json-schema.ts`: dựng từ `ProductType`, `SHARED_UNIT_SCHEMAS`, header; `io: 'input'`; kiểm `z.toJSONSchema` không ném (khoá `unrepresentable: 'any'` cho refine, ghi `x-rules`).
3. RED: `prepare-rule-change-*` — tệp `partial` 1 hồ sơ; `full` thiếu hồ sơ (= xoá); tham chiếu `pattern_set` không có; mã catalog sai; `odoo-columns` thiếu `record_id`; trùng `configuration`; `schema_version` 99; `format_version` 2; JSON hỏng; khoá `__proto__`; sửa 1 ô làm lỗi đơn vị khác (`CATALOG_PARAM_DANGLING`).
4. `merge-rule-file.ts` + `prepare-rule-change.ts` (≤ 200 dòng, tách merge).
5. `rule-change-diff.ts` dùng `unitChanges`; test thêm/sửa/xoá + đổi thứ tự danh sách (một thay đổi cả danh sách).
6. `rule-issue.ts` `detail`; chạy toàn bộ `tests/unit/rules/**` không đổi kỳ vọng.
7. `issue-sentence-keys.ts` + `ruleIssues.json` vi/en (câu ngắn, nói cách sửa: "Giá phải là số, ví dụ 12.99"); test phủ mã.
8. `form-field-descriptors.ts` + test (enum `group`, `cover_inside`, `method`, `license`).
9. Namespace rỗng + `index.ts`; guard chữ cấm.

## Todo List
- [ ] JSON Schema + ảnh chụp
- [ ] `prepareRuleChange` (tệp, đơn vị, nhiều đơn vị) + hợp nhất full/partial
- [ ] Khác biệt theo đơn vị
- [ ] `detail` + khoá câu + phủ mã + vị trí trong tệp
- [ ] Mô tả trường cho form
- [ ] Namespace + guard chữ cấm

## Success Criteria
- Test mới xanh; `npm test` xanh, test `tests/unit/rules/**` cũ không đổi một kỳ vọng.
- Tệp xuất hiện hành → `prepareRuleChange` 0 lỗi chặn, `diff` rỗng.
- Mỗi lỗi có: khoá câu tồn tại ở vi + en, vị trí hiển thị, dòng kỹ thuật; `filePointer` trỏ đúng chỉ số trong tệp.
- JSON Schema ảnh chụp ổn định; đổi một schema đơn vị mà không cập nhật ảnh chụp → test đỏ.

## Test matrix
| Lớp | Gì | Vì sao lớp này |
|---|---|---|
| Unit | schema, merge, diff, khoá câu, vị trí, mô tả trường, guard | Hàm thuần, rẻ, bắt đúng lỗi lô-gic |
| Integration | `prepareRuleChange` trên `rules-seed.json` thật + catalog repo | Chứng minh dùng đúng validator thật, không mô hình giả |
| E2E / axe | – | Chưa có UI (04+) |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| `z.toJSONSchema` ném với refine/record | M | M | `unrepresentable: 'any'` + `x-rules`; test chạy trên mọi kind |
| Thêm `detail` làm lệch test cũ | L | M | Chỉ thêm trường tuỳ chọn; chạy `tests/unit/rules/**` trước/sau |
| Câu tiếng Việt sai nghĩa với lỗi | M | M | Câu kèm dòng kỹ thuật; phase 09 dùng tệp lỗi mẫu kiểm từng câu |
| Kiểm cả bộ chậm với tệp lớn | L | L | Đo 72 hồ sơ; ngưỡng 300 ms trong test (bỏ qua trên CI chậm bằng hệ số) |

## Rollback
`git revert` commit phase: chỉ thêm file + trường tuỳ chọn; không dữ liệu.

## Security Considerations
Chỉ `JSON.parse`, không `eval`; `strictObject` chặn khoá lạ gồm `__proto__`; `z.record(MapKey)` thêm test `__proto__`/`constructor` (bị từ chối hoặc không làm bẩn prototype — RED nếu bẩn). Không đọc đường dẫn do người dùng đưa.

## Next Steps
02 dùng `prepareRuleChange` + JSON Schema; 05/06 dùng `formFieldDescriptors`; 09 dùng JSON Schema + khoá câu.
