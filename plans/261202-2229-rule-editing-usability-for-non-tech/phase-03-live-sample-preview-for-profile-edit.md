# Phase 03 — Xem trước trên 5–10 sản phẩm thật khi sửa hồ sơ

## Context Links
- Kiểm tra: `lib/checks/{runner,context}.ts` (`checkProduct`, `buildCheckers`, `loadCheckRules`, `buildPeerIndex`)
- Tác động có sẵn: `lib/rules/edit/{evaluate-rule-draft,impact-products,rule-impact,prepare-rule-change}.ts`, `worker/jobs/rules-impact.ts`
- Form: `components/features/rules-edit/profile/{profile-editor,use-profile-check}.tsx|ts`, `review/impact-panel.tsx`

## Overview
P1 · 10h · code xong, đã vào `main` (`6ea2d6d`, 03/12/2026) · chạy được ngay. Lib + API + một khối trên form hồ sơ (phase trang nhỏ, có cổng skill).

## Key Insights
- Tác động đầy đủ chạy ở worker (cả bộ, chậm). Xem trước chỉ cần **mẫu nhỏ cùng cấu hình** → chạy đồng bộ trong route API, < 1,5 s.
- Phải dùng đúng hàm kiểm (`checkProduct`) với bộ quy tắc cũ và bộ quy tắc có bản nháp → không viết lại lô-gic.
- `peer_mode` cần chỉ mục cùng loại trên **toàn** catalog → dựng `buildCheckers` từ cùng `CatalogInput` của lần kiểm gần nhất; checker cũ cache theo `rules_version`; bộ chính tả dùng lại (`makeSpellChecker` một lần).
- Chọn mẫu ổn định: ưu tiên sản phẩm có kết quả đang FAIL/MANUAL, rồi PASS, tối đa 10, sắp theo handle → hai lần gõ cùng giá trị ra cùng mẫu.

## Requirements
1. `POST /api/rules/preview` `{ unit: 'product-types/<slug>', value, baseVersion }` → `{ rows: [{handle,title,item,before:{status,reason},after:{status,reason}}], sampled, total }`; giá trị lỗi cấu trúc → `{ issues }` (dùng `prepareRuleChange` phần kiểm, không lưu nháp).
2. Khối "Thử trên sản phẩm thật" ở form hồ sơ: gõ → chờ 600 ms → gọi; huỷ request cũ (`AbortController`); dòng đổi kết quả tô nhẹ + nhãn "Đổi".
3. Cấu hình chưa có sản phẩm → "Chưa có sản phẩm nào của loại này trong lần kiểm gần nhất".
4. Không ghi DB, không tạo job.

## Architecture / Data flow
```
form (debounce 600ms) ─► POST /api/rules/preview
  route: parse → prepareRuleChange(check only) ─► rules mới (bộ nhớ)
         samplePreviewProducts(db, configuration, 10)
         checkersOld = cache[rules_version] ; checkersNew = buildCheckers(input, rulesMới, spell)
         rows = sample.map(p => diff(checkProduct(old,p), checkProduct(new,p)))
◄─ JSON ─ khối LiveSamplePreview
```

## Related Code Files
- Tạo: `lib/rules/preview/{sample-preview-products,run-sample-preview,preview-checkers-cache}.ts`, `app/api/rules/preview/route.ts`, `components/features/rules-edit/preview/{live-sample-preview,use-live-sample-preview}.tsx|ts`, `messages/{vi,en}/rules-preview.json`, `tests/unit/rules-preview/**`, `tests/e2e/rules-live-preview.spec.ts`
- Sửa: `profile/profile-editor.tsx` (1 dòng gắn khối), `messages/*/index.ts`, `guide-screen-rules.json` (§9)
- Không đụng: `lib/checks/**` (chỉ gọi), `worker/**`

## Implementation Steps
1. RED unit `run-sample-preview` trên DB `:memory:` từ fixture: đổi giá fixed 12→14 → sản phẩm giá 12 từ PASS sang FAIL; giá trị không đổi → mọi dòng `before == after`; `peer_mode` ra đúng như lần kiểm đầy đủ (so với `runChecks`).
2. RED unit chọn mẫu: ổn định, ưu tiên FAIL/MANUAL, ≤ 10.
3. Route + test hợp đồng (400 khi unit lạ, 409 khi `baseVersion` cũ — báo "quy tắc vừa đổi, tải lại").
4. Đo trên bản chép dữ liệu dev: p95 < 1,5 s; vượt → thu mẫu còn 5 và ghi vào báo cáo.
5. Cổng skill → khối UI → E2E: gõ giá → bảng mẫu hiện "Đổi".

## Todo List
- [x] Test RED chạy mẫu + chọn mẫu (`tests/unit/rules-preview/`)
- [x] Cache checker + route (`lib/rules/preview/`, `app/api/rules/preview/route.ts`)
- [ ] Đo hiệu năng trên bản chép (p95 < 1,5 s): chưa thấy số đo ghi lại
- [x] Khối UI (`components/features/rules-edit/preview/`)
- [ ] E2E + axe: có `tests/e2e/rules-live-preview.spec.ts`, chưa chạy lại trên bản golden hợp lệ

## Success Criteria
Kết quả mẫu trùng kết quả của job tác động đầy đủ cho cùng sản phẩm (test); p95 < 1,5 s; E2E xanh.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | chạy mẫu so với `runChecks` | Không lệch nghiệp vụ |
| Hợp đồng API | 200/400/409 | Biên |
| E2E | gõ → "Đổi" | Luồng thật + debounce |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Dựng checker mới mỗi lần gõ chậm (chính tả, chỉ mục cùng loại) | H | M | Cache phần không đổi; chỉ dựng lại phần giá/tên của hồ sơ; đo ở bước 4 |
| Kết quả xem trước khác kết quả thật | L | H | Test so với `runChecks`; dùng cùng hàm |
| Server bị gọi dồn | M | L | Debounce + huỷ request cũ; một request đang chạy mỗi tab |

## Rollback
`git revert`; route mới, không dữ liệu.

## Security Considerations
Route chỉ đọc; nhận giá trị hồ sơ qua cùng bộ kiểm cấu trúc như nháp; giới hạn kích thước body như `/api/rules/drafts`.

## Next Steps
05 (form đổi tiếp), 10 (dùng lại route cho khớp mẫu tên).
