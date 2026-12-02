---
title: "Hướng dẫn dùng app ngay trong app: trang /guide, trang con theo màn + gợi ý theo từng trang"
description: "Trang Hướng dẫn tổng quan + 12 trang con /guide/<màn> giải thích từng khối, cột, nút, con số, tình huống; câu mô tả/bước tiếp theo trên PageHeader + EmptyState."
status: in-progress
priority: P2
effort: 40.5h
branch: main
tags: [ui, ux, onboarding, i18n, docs]
created: 2026-12-01
work_type: feature
spec_waived: "Bỏ qua spec (Recommended)"
relatedPlans: [261201-1558-evondevkit-ui-ux-redesign, 261201-1739-i18n-vietnamese-english, 261201-1055-unified-rule-standard]
blockedBy: [261201-1739-i18n-vietnamese-english]
blocks: [261201-1558-evondevkit-ui-ux-redesign, 261202-0025-rule-import-and-editing]
---

# Hướng dẫn dùng app ngay trong app

App `pdp-audit-web/` (git root, `main`). Người đọc: Vi (vận hành, không rành kỹ thuật) và người mới. Hai lớp:
- **Lớp 1** — trang `/guide` ("Hướng dẫn") trong sidebar: (a) luồng hằng ngày theo bước, mỗi bước một nút tới đúng trang + các luồng phụ; (b) bản đồ mọi màn: để làm gì, khi nào vào; (c) giải thích nhãn trạng thái; (d) sự cố người dùng thấy trên giao diện và cách xử lý.
- **Lớp 2** — gợi ý theo trang: `description` của `PageHeader` nói trang để làm gì / bước tiếp theo; mọi trạng thái rỗng dùng `EmptyState` có `description` + `action` chỉ bước tiếp. Không thành một đợt riêng: thêm **§9** vào [page-phase-procedure.md](../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md) để UI 05–10 làm luôn khi dựng trang; trang đã dựng trước §9 (dashboard) sửa ở phase 03.

Không popup tour (lớp 3 hoãn). Không component mới (hạ tầng `description`/`action` đã có). Không đổi hành vi; mọi câu trong hướng dẫn phải đối chiếu được với code (bảng đối chiếu ở phase 02). Không đụng `lib/{checks,rules,views,db,scan,season,sources,jobs}/**`, `app/api/**`, `worker/**`.

## Phases

| Phase | Name | Status |
|---|---|---|
| 01 | [Viết §9 vào page-phase-procedure (chuẩn câu gợi ý theo trang)](phase-01-page-hint-guidelines-section-9.md) (0.5h) | completed (02/12, chữ trong plan UI) |
| 02 | [Nháp nội dung hướng dẫn (vi), đối chiếu code, chủ dự án duyệt](phase-02-guide-content-draft-verified-against-code.md) (4h) | completed (duyệt 02/12) |
| 03 | [Sửa lại gợi ý trên trang đã dựng trước §9 (dashboard)](phase-03-retrofit-hints-on-already-rebuilt-pages.md) (1h) | completed (ad0f28e, 39762d0, ff80bf5) |
| 04 | [Trang `/guide` + mục nav + messages vi/en + E2E/axe + guard mô tả trang](phase-04-guide-page-nav-messages-and-tests.md) (7h) | completed (`9da2ca0`, `23eb1f4`, `8832340`, `4d26522`, 02/12) |
| 05 | [Docs: README trỏ tới Hướng dẫn, log chạy song song](phase-05-readme-and-docs-link-to-guide.md) (0.5h) | pending |
| 06 | [Khung trang con `/guide/<màn>`: danh sách màn, bố cục mục, mẫu nháp, chống lệch](phase-06-screen-guide-structure-and-draft-template.md) (1h) | completed (02/12, chữ plan) |
| 07 | [Nháp nhóm A: Collections, một collection, một sản phẩm](phase-07-screen-guide-draft-group-a-collections-and-products.md) (4h) | completed (nháp duyệt 02/12, đã nhập ở `df0d787`) |
| 08 | [Nháp nhóm B: Dashboard, Season, một dịp, Sản phẩm lệch nguồn](phase-08-screen-guide-draft-group-b-dashboard-season-mismatches.md) (3h) | completed (nháp duyệt 02/12, đã nhập ở `df0d787`) |
| 09 | [Nháp nhóm C: Nguồn dữ liệu · Jobs, Cài đặt, Kiểm tra ảnh](phase-09-screen-guide-draft-group-c-sources-settings-image-check.md) (3.5h) | completed (nháp duyệt 02/12, đã nhập ở `df0d787`) |
| 10 | [Nháp nhóm D: Quy tắc (4 thẻ), Báo cáo](phase-10-screen-guide-draft-group-d-rules-and-reports.md) (3.5h) | completed (nháp duyệt 02/12, đã nhập ở `df0d787`) |
| 11 | [Route `/guide/[screen]`, bộ dựng, test chống lệch + nhập nhóm A](phase-11-screen-guide-route-renderer-tests-and-group-a.md) (7h) | completed (`df0d787`, 02/12) |
| 12 | [Nhập nhóm B, C, D (mỗi nhóm một commit)](phase-12-screen-guide-import-groups-b-c-d.md) (4h) | completed (`df0d787`, `643c4ea`, 02/12) |
| 13 | [Link "Hướng dẫn màn này" trên mỗi màn (tuỳ câu hỏi 1)](phase-13-this-screen-guide-link-on-every-page.md) (1.5h) | pending (tuỳ chọn) |

## Phụ thuộc
`01` chạy ngay (chỉ sửa file plan). `02` chạy ngay (đọc code, ghi nháp trong thư mục plan). `03` chờ i18n 02 **và** commit trích chữ dashboard của plan i18n (sửa giá trị trong `messages/{vi,en}/dashboard.json`). `04` chờ `02` (đã duyệt) + i18n 01 + i18n 02 (`NavItem.key`, `shell.json`); làm **trước UI 11**. `05` chờ `04`.
Chuỗi chung: `UI 02 → i18n 01 → i18n 02 → UI 04…10 (mỗi phase làm §8 + §9) → [03, 04] → UI 11 → i18n 03`. **Cập nhật 02/12:** UI 04–10 đã xong; chữ trang trích ở i18n 03 mới → `i18n 02 → {i18n 03 (trích trang), 04 ở đây} → 03 ở đây (sau commit dashboard của i18n 03) → UI 11 → i18n 04`.
- Plan UI `261201-1558`: UI 11 `blockedBy` phase 04 ở đây (soi luồng + V6 + axe gồm `/guide`); đã ghi chú vào plan.md + phase-11 kia. UI 05 đang dở trong cây làm việc: commit trước khi có §9 → thêm route 05 vào phase 03.
- Plan i18n `261201-1739`: namespace `guide` thêm vào danh sách của i18n 01 (ghi chú đã thêm). i18n 01 đã commit khi phase 04 chạy → phase 04 tự tạo `messages/{vi,en}/guide.json` + 1 dòng mỗi `index.ts`.
- **Trang con (02/12):** `06` chạy ngay sau khi người dùng trả lời câu hỏi mở. `07`–`10` **song song** sau `06` (mỗi nhóm một file nháp, chỉ đọc code), người dùng duyệt **từng nhóm**. `11` chờ `06` + `07` duyệt. `12` chờ `11` + nhóm tương ứng duyệt (B/C/D theo thứ tự duyệt, tuần tự trong một phiên). `13` chờ `12` và câu hỏi 1. `05` không đổi.
- Plan sửa quy tắc `261202-0025`: phase 12 ghi chú 1 dòng vào plan.md kia — thêm sửa quy tắc thì sửa `guide-screen-rules.json` (§9 bước 6).
- Plan quy tắc `261201-1055`: không chặn. Mục `/rules` trong hướng dẫn chỉ trỏ tới route có thật lúc phase 04 chạy.

## Sở hữu file
01 `../261201-1558-evondevkit-ui-ux-redesign/page-phase-procedure.md` (chỉ thêm §9) · 02 `guide-content-draft-vi.md` (trong thư mục plan này) · 03 `app/(pages)/page.tsx` (chỉ `description`), `components/features/dashboard/missing-references-panel.tsx` (chỉ khối rỗng), `messages/{vi,en}/dashboard.json` (khoá liên quan) + route UI đã commit trước §9 (nếu có) · 04 `app/(pages)/guide/**`, `components/features/guide/**`, `messages/{vi,en}/guide.json`, 1 mục `lib/ui/nav-items.ts`, 1 khoá `messages/{vi,en}/shell.json` (`nav.guide`), `tests/e2e/guide.spec.ts`, 1 mục `tests/e2e/accessibility.spec.ts`, `tests/unit/ui/page-header-description-guard.test.ts`, 1 dòng `docs/i18n.md` (bảng namespace) · 05 `README.md` (2 dòng), `docs/parallel-run-log.md` (1 dòng).
06–10 chỉ file trong thư mục plan này (06 `phase-06…`; 07–10 mỗi phase một `guide-screens-draft-<nhóm>.md`). 11 `app/(pages)/guide/[screen]/**`, `components/features/guide/**` (khung + `screens/`), `messages/{vi,en}/guide-screen-*.json`, `guide.json` (`screenPage.*`), +dòng `messages/{vi,en}/index.ts`, `tests/e2e/guide-screens.spec.ts`, `tests/unit/ui/guide-{screens-coverage,bold-names-match-ui}.test.ts`, +mục `accessibility.spec.ts`, 1 dòng `docs/i18n.md`, §9 bước 6 của page-phase-procedure. 12 cùng file 11 (tuần tự). 13 `components/shell/page-header.tsx`, `lib/ui/guide-slug-for-path.ts`, 1 khoá `shell.json`.
Không phase nào chạy song song trên cùng file. `nav-items.ts`/`shell.json`/`accessibility.spec.ts` sửa tuần tự sau chủ của chúng (UI 02, i18n 02) và trước UI 11.

## Quyết định (người dùng 2026-12-01, không hỏi lại)
1. Bỏ qua spec; feature. 2. Lớp 2 qua §9 trong phase trang, không đợt riêng; retrofit trang đã dựng. 3. `/guide` sau i18n 01, trước UI 11; mọi chữ qua next-intl, namespace `guide`, vi mặc định, en đủ. 4. Người đọc không rành kỹ thuật: không tên file/lệnh/khái niệm code (trừ việc người dùng phải làm, vd "bấm đúp Start PDP Audit.bat"); không tour. 5. Theo `DESIGN.md` + skill `evon:ui-ux` (Mint sương, chỉ sáng); `/guide` qua cổng skill như phase trang.
Planner chốt (đổi được): guard test mô tả trang làm bằng quét mã nguồn (rẻ, phase 04); tên nhãn trong bảng giải thích lấy lại khoá `common.status.*` của i18n 02 (DRY), chỉ phần giải thích nằm trong `guide`.

## Kiểm chứng tổng
Mỗi phase code: typecheck + lint + `npx vitest run --config vitest.required.ts tests/unit/ui tests/unit/i18n <test trang>` + spec E2E liên quan + `accessibility.spec.ts`; `git diff --name-only` không chạm thư mục cấm. Done: `/guide` có trong sidebar, mọi link trong trang trả < 400, axe 0 serious/critical; 12 trang con `/guide/<màn>` (axe sạch, en đủ), test coverage màn/cột + test tên đậm khớp UI xanh; test khớp khoá vi/en gồm `guide`; guard mô tả trang xanh; chủ dự án duyệt nội dung (phase 02) và bản dựng (cổng skill).

## Rollback
Mỗi phase một commit cục bộ (tác giả `Hoàng Vi <tranhoangvi7401@gmail.com>`, không nhắc AI) → `git revert`. Gỡ `/guide`: revert commit 04 (mục nav, namespace đi cùng). §9 là chữ trong plan: xoá mục. Phase 11–13: tác giả theo git config cục bộ; gỡ trang con: revert commit 12 (từng nhóm) rồi 11; gỡ link màn: revert 13.

## Quyết định trang con (người dùng 2026-12-02, không hỏi lại)
1. Link "Hướng dẫn màn này": có, tự sinh ở đầu trang cạnh breadcrumb (một chỗ sửa khung chung) → phase 13 làm.
2. Quy tắc: một trang con `/guide/rules`, 4 phần theo tab.
3. Chữ: 12 file phẳng `messages/{vi,en}/guide-screen-<slug>.json` (theo đề xuất, câu kỹ thuật).
4. `/guide` dẫn sang trang con qua bản đồ màn (tên màn mở trang con, "Mở màn" cho màn không tham số); 5 bước giữ đúng một link.
5. Thứ tự: nháp 4 nhóm song song; nhóm A duyệt xong dựng ngay, B–D duyệt tới đâu nạp tới đó.
6. Ngưỡng (24 giờ, 14 ngày, 50 MB…): chép vào chữ kèm nguồn đối chiếu + quy tắc §9, không thêm export (theo đề xuất, câu kỹ thuật).

## Câu hỏi mở
Cuối [phase-04](phase-04-guide-page-nav-messages-and-tests.md#câu-hỏi-mở) (đã xử lý ở 04).

### Câu hỏi mở (trang con, 02/12)
1. **Link "Hướng dẫn màn này" trên màn thật?** A. Tự sinh ở PageHeader cạnh breadcrumb, mọi màn (đề xuất: một chỗ sửa, màn mới tự có) · B. Như A nhưng chỉ màn danh sách · C. Không, chỉ vào từ `/guide`. → phase 13.
2. **Quy tắc:** một trang con `/guide/rules` có 4 phần theo thẻ (đề xuất: khung, băng trạng thái, sự cố dùng chung viết một lần) hay 4 trang con?
3. **Chữ trang con:** 12 file `guide-screen-<slug>.json` (đề xuất: đúng quy ước một file một namespace, không sửa test khớp khoá) · một file `guideScreens` lớn (~700 dòng) · thư mục con (phải sửa test của plan i18n).
4. **`/guide` trỏ trang con thế nào?** Đề xuất: tên màn trong bản đồ màn → trang con, thêm link nhỏ "Mở màn" cho route không tham số; luồng 5 bước giữ đúng một link tới màn thật (E2E hiện ép), không thêm link trang con. Phương án khác: mỗi bước thêm "Xem chi tiết" (đổi kỳ vọng E2E).
5. **Thứ tự:** nháp 4 nhóm song song, dựng khi nhóm A duyệt, nhập B–D khi từng nhóm duyệt (đề xuất) — hay chờ duyệt đủ 4 nhóm rồi dựng một lần?
6. **Ngưỡng số (24 giờ, 14 ngày, 90 ngày, 50 MB…)** chép vào chữ + cột đối chiếu + §9 bước 6 (đề xuất: không thêm export vào code chỉ để hướng dẫn đọc) — hay export hằng số để chữ lấy thẳng từ code (sửa file của trang, thêm ~6 export)?

**Cập nhật 02/12 (người dùng "ok", cách A):** UI 11 đã bắt đầu ở phiên khác trước phase 04 → để UI 11 commit xong rồi mới chạy phase 04; phần UI 11 lẽ ra soát cho `/guide` (axe, luồng) làm luôn trong phase 04. Phase 04 chạy trong phiên mở ở `pdp-audit-web` (cần cổng `/evon:ui-ux`).
