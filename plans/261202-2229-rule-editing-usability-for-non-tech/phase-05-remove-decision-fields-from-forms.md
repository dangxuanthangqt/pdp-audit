# Phase 05 — Bỏ ô "Quyết định" khỏi form (giữ dữ liệu)

## Context Links
- `lib/rules/decision-schema.ts` (`Decision` tuỳ chọn ở mọi chỗ; `TextItem` dạng `{value, decision}`)
- `components/features/rules-edit/fields/decision-fields.tsx` (`DecisionFields`, `DecisionDefaults`) — dùng ở ~18 component (`grep -rl DecisionFields components`)
- Xác nhận có lý do: `review/{confirm-change-dialog,reason-field}.tsx`; lịch sử: `lib/views/rule-history-read-model.ts`

## Overview
P2 · 6h · code xong trên nhánh `usability-phase-05` (`86eb381` + commit điền quyết định ở `apply`), còn E2E + xem giao diện (03/12/2026) · chờ 03, 04 (đã xong) (cùng đụng `profile-editor.tsx`, form nhóm chung). Phase trang (cổng skill ngắn: chỉ bỏ khối). **Câu hỏi mở 3.**

## Key Insights
- Lý do đã hỏi ở bước xác nhận; người + ngày đã ghi ở bộ thay đổi → ô "Quyết định" lặp lại và làm form dài gấp đôi.
- Mô hình form đã khứ hồi giá trị (`toValue(toForm(v)) == v`) → `decision` cũ đi qua nguyên vẹn nếu form không hiện ô; **không đổi dữ liệu, import/export**.
- "Ai quyết định / vì sao" vẫn cần đọc được: hiện chỉ đọc trong popover nghĩa trường (phase 06) từ `decision` đã lưu + "Sửa lần cuối: {người} · {ngày} · {lý do}" từ lịch sử.
- Mục mới (dòng giá mới, từ mới) không có `decision` (schema cho phép) → không tự chế dữ liệu.

## Requirements
1. Bỏ `DecisionFields` khỏi mọi form sửa; mô hình form giữ `decision` dạng chỉ đọc (pass-through) — test khứ hồi cũ vẫn xanh.
2. `TextItem` dạng `{value, decision}`: sửa chữ của từ → giữ `decision` cũ? Không: từ đã đổi là giá trị khác → bỏ `decision` của từ đó (ghi rõ trong khác biệt "bỏ ghi chú quyết định của từ cũ"). Từ không đổi → giữ.
3. Read model nhỏ `lastChangeOf(unit, path?)` từ lịch sử (người, ngày, lý do) cho phase 06.
4. Không đổi trang lịch sử, không đổi API nháp.

## Related Code Files
- Sửa: ~18 component có `DecisionFields` trong `components/features/rules-edit/{profile,shared-units}/**`, `fields/word-list-editor.tsx`, các `*-model.ts` liên quan (giữ `decision` pass-through)
- Tạo: `lib/views/rule-last-change.ts`, `tests/unit/rules-edit-ui/decision-pass-through.test.ts`, `tests/unit/views/rule-last-change.test.ts`
- Xoá (nếu không còn ai dùng): `fields/decision-fields.tsx` + khoá `decision.*` trong `rules-profile-edit.json`/`rules-shared-edit.json` (giữ khoá dùng ở trang xem)

## Implementation Steps
1. RED: sửa giá một hồ sơ có `decision` qua form → giá trị gửi đi giữ nguyên `decision`; sửa chữ một từ có `decision` → từ mới là chuỗi trơn.
2. RED `rule-last-change` trên lịch sử fixture.
3. Bỏ khối khỏi form từng file; chạy test khứ hồi phase 05/06 của plan 0025.
4. Cổng skill (ảnh trước/sau form ngắn lại) → E2E sửa hồ sơ/nhóm cũ vẫn xanh (sửa spec chỉ chỗ tìm ô quyết định).

## Todo List
- [x] Câu hỏi mở 3: **chưa có câu trả lời của chủ dự án**; làm theo đề xuất (không tự ghi `decision`). Đổi ý = `git revert`, dữ liệu không đổi.
- [x] Test pass-through + từ đổi (`tests/unit/rules-edit-ui/decision-pass-through.test.ts`: mọi đơn vị của seed khứ hồi giữ đủ `decision`)
- [x] Bỏ `DecisionFields` ở 14 form (profile 6 file + `price-pair-field`, nhóm chung 7 file + panel "Quyết định của nhóm" + ô trong `compact-text-box`). Còn lại: `catalog-notes/*` (ghi chú của người dùng, có phần Quyết định riêng; không thuộc form sửa quy tắc) và chính `fields/decision-fields.tsx`.
- [x] `lib/views/rule-last-change.ts` (`lastChangeOf(h, unit, path?)`) + test `tests/unit/views-extra/rule-last-change.test.ts`
- [x] Việc mở đã chọn (b): `applyRuleDraft` điền `decision` cho mục sửa trong app còn thiếu (`lib/rules/edit/stamp-missing-decisions.ts`; người xác nhận, ngày, nguồn "Sửa trong app", lý do làm ghi chú). Chỉ cho bản nháp `ui`; import/hoàn tác không đổi. Test `tests/unit/rules-edit/stamp-missing-decisions.test.ts`.
- [x] Gỡ mã chết: `changedHints`, `groupDecisionIsStale`, khối hướng dẫn `peDecision`/`seDecision`, khoá `rulesSharedEdit.section.decision`, props `actor`/`today` của hai editor
- [ ] E2E sửa hồ sơ/nhóm: chỉ sửa `rules-profile-edit.spec.ts` (bản nhân bản không còn "Chưa ghi ai quyết định."), **chưa chạy** (không có bản golden)
- [ ] Cổng `evon:ui-ux` (ảnh form trước/sau): chưa làm

### Đã giải quyết (phát hiện khi làm)
- `decisions-changed-since-cutover.ts` nâng `RULE_WITHOUT_DECISION` thành cảnh báo cho mục sửa trong app mà chưa có quyết định, mà form không còn ô Quyết định. Chủ dự án chọn (b) ngày 03/12/2026: điền ở `apply`. Lưu ý: chỉ điền chỗ **còn thiếu** (không ghi đè `decision` đã có; lần sửa cuối đọc từ lịch sử), và bộ thay đổi ghi thêm các lá `decision` mà màn khác biệt chưa hiện.
- Còn dùng `rulesProfileEdit.decision.changedHint` + prop `changedHint` của `DecisionFields`: không còn nơi nào truyền; bỏ khi dọn catalog-notes.

## Success Criteria
`grep -rl DecisionFields components` rỗng; vòng xuất → sửa giá → xuất: chỉ đổi giá, `decision` giữ; test cũ xanh.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Mất `decision` khi form dựng lại giá trị | M | H | Test pass-through mọi đơn vị trong `rules-seed.json` |
| Chủ dự án muốn vẫn ghi quyết định cho mục mới | M | L | Câu hỏi mở 3; nếu có → điền từ bước xác nhận ở `apply` (1 chỗ) |

## Rollback
`git revert`; dữ liệu không đổi.

## Security Considerations
Không có.

## Next Steps
06 (popover đọc `decision` + lần sửa cuối), 12.
