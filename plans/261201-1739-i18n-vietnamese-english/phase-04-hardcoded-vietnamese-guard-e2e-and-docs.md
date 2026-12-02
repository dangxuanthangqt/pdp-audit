# Phase 04 — Chặn chữ Việt cứng, E2E đổi ngôn ngữ, axe EN, soát bản Anh, docs

## Context Links
- [phase-01](phase-01-next-intl-foundation-and-message-catalogs.md) (`scripts/i18n/vietnamese-literal-scanner.ts`), [phase-02](phase-02-shell-shared-components-and-language-switch.md), [phase-03](phase-03-extract-strings-on-already-rebuilt-pages.md) (đã trích mọi trang)
- Plan UI: [phase-11](../261201-1558-evondevkit-ui-ux-redesign/phase-11-flow-review-compare-docs-e2e.md) (sở hữu `tests/e2e/accessibility.spec.ts`, `DESIGN.md`, xoá trang `/design-system`)
- App: `tests/e2e/support/**`, `playwright.config.ts`, `docs/i18n.md`, `DESIGN.md` (dòng "Tiếng Việt có dấu cho nhãn giao diện"), `AGENTS.md`, `docs/parallel-run-log.md`

## Overview
P2 · pending · 6h · **blockedBy i18n 03 + UI 11** (mọi trang đã trích, `/design-system` đã xoá). Khoá cửa: test chặn chữ Việt cứng, E2E đổi ngôn ngữ, axe trên bản Anh, soát chữ Anh, tài liệu.

## Key Insights
- Quét bằng TypeScript compiler API (phase 01), không grep: chú thích tiếng Việt rất nhiều và hợp lệ.
- Chỗ còn chữ Việt có lý do (allowlist, mỗi dòng một lý do): `app/api/**` (payload API, ngoài phạm vi), giá trị dữ liệu lưu DB nếu có (vd. phản hồi "Đúng/Sai" nếu là giá trị chứ không phải nhãn — kiểm khi chạy), câu lỗi server đi qua nguyên văn. Phạm vi quét: `app/**`, `components/**`, `lib/ui/**`, `.ts/.tsx` không phải test. `lib/{rules,image-check,checks}` không quét (thông điệp server/dữ liệu, ngoài phạm vi).
- Không sửa `accessibility.spec.ts` (UI 11 sở hữu): axe EN đặt trong spec mới.
- Dự án không có `project-changelog.md`; nhật ký thay đổi giao cho Vi là `docs/parallel-run-log.md` → thêm một dòng ở đó, không tạo file changelog mới.

## Requirements
- `tests/unit/i18n/no-hardcoded-vietnamese.test.ts`: quét phạm vi trên, so allowlist `tests/unit/i18n/vietnamese-literal-allowlist.ts` (`{file, text, reason}`); dòng mới ngoài allowlist → đỏ; dòng allowlist không còn gặp → đỏ (allowlist không mục).
- `tests/e2e/locale-switch.spec.ts`: mở `/` (vi) → bấm "EN" → `html[lang=en]`, link menu "Settings" có, "Cài đặt" không → axe (cùng helper `accessibility.spec` dùng) 0 serious/critical trên `/` và `/collections/<handle>` bản EN → bấm "VI" → `lang=vi`, "Cài đặt" có lại. Context mới mỗi test (cookie không rò).
- `en` soát toàn bộ: thuật ngữ thống nhất (Pass/Fail/Manual check/No reference/Skipped/Pending; Review; Collection; Season), không còn chuỗi vi bị chép sang en, độ dài không làm tràn (ảnh 1280 + 375 mỗi route ở EN).
- Docs: `docs/i18n.md` cập nhật (allowlist, quy trình thêm chữ, ai soát chữ Anh); `DESIGN.md` dòng nhãn → "Nhãn giao diện qua `messages/`; vi mặc định có dấu, en bắt buộc đủ khoá; chữ quy tắc và lý do giữ tiếng Anh vì là dữ liệu"; `AGENTS.md` một dòng **ngoài** khối `nextjs-agent-rules` trỏ `docs/i18n.md`.
- Xoá `count()` ở `components/features/shared/format.ts` nếu không còn người gọi (`rg "count\(" components app`).

## Architecture
Chỉ test + tài liệu + sửa chữ `en`. Sửa trang (nếu quét ra chữ sót) = một khoá mới trong namespace của trang đó, commit riêng theo route.

## Related Code Files
- Tạo: `tests/unit/i18n/no-hardcoded-vietnamese.test.ts`, `tests/unit/i18n/vietnamese-literal-allowlist.ts`, `tests/e2e/locale-switch.spec.ts`.
- Sửa: `messages/en/*.json` (soát), `messages/vi/*.json` + file trang chỉ khi quét ra chữ sót, `docs/i18n.md`, `DESIGN.md`, `AGENTS.md`, `docs/parallel-run-log.md`, `components/features/shared/format.ts` (xoá `count` nếu thừa).

## Implementation Steps
1. `npm run i18n:scan -- app components lib/ui` → phân loại: sót (trích) / có lý do (allowlist).
2. Trích chỗ sót (commit `fix(i18n): move leftover strings on <route> to messages` theo route).
3. Test chặn + allowlist; thêm vào nhóm `tests/unit/i18n` (đã có trong `vitest.required.ts`).
4. `locale-switch.spec.ts`; chạy cùng toàn bộ E2E.
5. Soát `en`: đọc từng namespace, bảng thuật ngữ đặt trong `docs/i18n.md`; chụp EN 1280/375 mọi route (probe skill hoặc Playwright), sửa tràn bằng chữ ngắn hơn, không bằng CSS mới.
6. Docs, `DESIGN.md`, `AGENTS.md`, dòng `parallel-run-log.md` ("i18n", "Thêm nút VI/EN; mặc định tiếng Việt, không đổi gì nếu không bấm EN").
7. Kiểm toàn bộ; commit `test(i18n): guard against hard-coded Vietnamese and cover the language switch`, `docs(i18n): how to add a UI string`.

## Todo List
- [ ] Quét + trích sót
- [ ] Test chặn + allowlist có lý do
- [ ] E2E đổi ngôn ngữ + axe EN
- [ ] Soát en + ảnh EN mọi route
- [ ] Docs, DESIGN.md, AGENTS.md, log Vi

## Success Criteria
`npm run typecheck && npm run lint && npm test` mã 0 (gồm `no-hardcoded-vietnamese`, parity khoá); `T=bui; npm run ${T}ld` mã 0; `E2E_PYTHON_DB=<snapshot> npm run test:e2e` (gồm `locale-switch.spec`) mã 0; axe EN 0 serious/critical; allowlist mỗi dòng có `reason`; ảnh EN mọi route không tràn ngang ở 375; `git diff --name-only <commit i18n 01>^..HEAD -- lib/checks lib/rules lib/views lib/db app/api worker` không có file do plan này.

## Scope Contract
- **Changed**: test mới, chữ en, docs, chữ sót (nếu có).
- **Impacted**: toàn app ở EN; quy ước cho mọi phase sau.
- **Will verify**: `npm test` đủ + E2E đủ + build (cuối plan — fail open, chạy hết).
- **Deliberately skipped**: không gì.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Allowlist phình để "cho xanh" | M | M | Mỗi dòng cần `reason`; reviewer soát allowlist; mục thừa làm đỏ |
| Chữ Anh dài làm vỡ bố cục | M | L | Ảnh EN mọi route; rút gọn chữ |
| axe EN ra lỗi `lang`/tên truy cập | L | M | `lang` từ layout; `aria-label` có khoá en |
| Dịch nhầm dữ liệu (tên quy tắc) | L | M | Phạm vi quét không gồm dữ liệu; review en |

## Rollback
`git revert` từng commit (test, docs, trích theo route).

## Security Considerations
Spec E2E không ghi cookie ra ngoài context; ảnh có dữ liệu sản phẩm không đẩy lên chỗ công khai.

## Next Steps
Đóng plan. Plan "màn hình sửa quy tắc" sau cutover viết chữ qua khoá ngay từ đầu.

## Câu hỏi mở
1. Số ở tiếng Việt: giữ `1,240` (như hiện tại, khớp bản Python khi Vi đối chiếu; mặc định plan) hay đổi sang chuẩn VN `1.240` (sửa `formatInteger` + 3 kỳ vọng test: `pages-render-read-model`, `image-check-page`, `dashboard.spec`)?
2. Ai soát chữ Anh cuối cùng (lập trình viên hay người dùng tiếng Anh nào)? Mặc định: lập trình viên, theo bảng thuật ngữ.
3. Nút VI/EN có cần ẩn với Vi tới khi cutover xong không? Mặc định: hiện luôn (không bấm thì không đổi gì).

## Ghi chú 02/12 — allowlist
- `lib/rules/rule-provenance-phrases.ts`: cụm cố định lưu cùng quy tắc (dùng để so khớp và ghi DB, không phải chữ giao diện) — allowlist như `lib/ui/search-normalize.ts`.
- Nội dung quy tắc tiếng Việt trên `/rules/catalog` ở EN là dữ liệu (dịch thuộc plan `261202-0025`) → E2E "không chữ Việt ở EN" phải miễn `/rules/catalog`.
