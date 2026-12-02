# Phase 06 — Khung trang con `/guide/<màn>`: danh sách màn, bố cục mục, mẫu nháp, cách chống lệch

## Context Links
- Quyết định người dùng 02/12: hướng dẫn chi tiết hơn, mỗi màn một trang con `/guide/<màn>`; `/guide` giữ làm trang tổng quan. Câu hỏi mở 1–6 đã chốt: [plan.md](plan.md) "Quyết định trang con (người dùng 2026-12-02)".
- [phase-02](phase-02-guide-content-draft-verified-against-code.md) (cách nháp + cột đối chiếu) · [guide-content-draft-vi.md](guide-content-draft-vi.md) (mẫu bảng, giọng văn) · [phase-04](phase-04-guide-page-nav-messages-and-tests.md) ("Kết quả 02/12")
- App: `components/features/guide/guide-sections.ts` (`GUIDE_SCREENS`, `GuideTarget`), `app/(pages)/guide/page.tsx`, `messages/vi/index.ts` (tên namespace), `docs/i18n.md`, `tests/unit/i18n/message-catalog-parity.test.ts`, `tests/unit/ui/page-header-description-guard.test.ts`

## Overview
P2 · **completed (02/12)** · 1h. Chỉ là chữ trong plan: chốt danh sách trang con, bố cục cố định của một trang con, mẫu bảng nháp dùng chung cho 4 nhóm nháp (07–10), luật chữ và cách giữ nội dung khớp giao diện. Nháp 07–10 và dựng 11–12 theo đúng khung này, không tự đặt bố cục riêng. **File này là khung duy nhất** — 07–10 chỉ cần file này + file phase của mình.

## Quyết định 02/12 (từ plan.md, khoá khung)
1. Link "Hướng dẫn màn này" tự sinh cạnh breadcrumb mọi màn → phase 13; nháp không viết link này.
2. Quy tắc: **một** trang con `/guide/rules`, 4 phần theo thẻ.
3. Chữ: 12 file phẳng `messages/{vi,en}/guide-screen-<slug>.json`, namespace `guideScreen<Slug>` (PascalCase slug, vd `guideScreenCollectionDetail`).
4. `/guide` → trang con qua bản đồ màn; 5 bước giữ đúng một link. Nháp không đổi `guide.json`.
5. Nháp 4 nhóm song song; nhóm A duyệt → 11 dựng; B–D duyệt tới đâu nạp tới đó (12).
6. Ngưỡng số chép thẳng vào chữ, có đối chiếu `file:dòng`; không thêm export. §9 bước 6 mở rộng ở phase 11 (chủ file theo plan.md).

## Key Insights
- 15 mục bản đồ màn → **12 trang con**: 4 mục Quy tắc gộp `/guide/rules` (khung, băng trạng thái, sự cố dùng chung viết một lần). Bản đồ màn trỏ `/guide/rules#product-types|catalog|shared|history`.
- Bảng sản phẩm (listing) dùng ở một collection và phần B của một dịp → giải thích **một lần** ở `/guide/collection-detail`; `season-detail` chỉ nói khác biệt + link `/guide/collection-detail#columns`.
- `/products` (không handle) chỉ chuyển về Collections → không có trang con; nhắc ở `purpose` của `product-detail`.
- Thư mục `[screen]` được guard mô tả trang miễn → mô tả trang con kiểm bằng E2E (phase 11).
- Ngưỡng số (24 giờ, 14 ngày, 7 ngày, 90 ngày, 1 giờ, 50 MB…) phần lớn viết thẳng trong component, không export → chép vào chữ + đối chiếu + checklist §9 bước 6.
- Một số chữ UI tự nó chứa lệnh (vd `collectionDetail.checkImagesHint` có `<code>/check-images …</code>`): hướng dẫn **không chép lại** lệnh, chỉ nói "làm theo dòng gợi ý trên màn"; ghi "?" nếu cần người dùng quyết.

## Requirements

### 1. Danh sách trang con (slug = phần URL)
| Nhóm · file nháp | slug | Màn (`GUIDE_SCREENS.id`) | Route thật | Namespace UI chính |
|---|---|---|---|---|
| A (07) · `guide-screens-draft-a-collections-and-products.md` | `collections` · `collection-detail` · `product-detail` | collections · collectionDetail · productDetail | `/collections`, `/collections/[handle]`, `/products/[handle]` | `collections`, `collectionDetail`, `listing`, `productDetail` |
| B (08) · `guide-screens-draft-b-dashboard-season-mismatches.md` | `dashboard` · `season` · `season-detail` · `mismatches` | dashboard · season · seasonDetail · mismatches | `/`, `/season`, `/season/[slug]`, `/mismatches` | `dashboard`, `season`, `mismatches` |
| C (09) · `guide-screens-draft-c-sources-settings-image-check.md` | `sources` · `settings` · `image-check` | sources · settings · imageCheck | `/sources`, `/settings`, `/image-check` | `sources`, `settings`, `imageCheck`, `odooValues` |
| D (10) · `guide-screens-draft-d-rules-and-reports.md` | `rules` (4 phần) · `reports` | rulesProductTypes/Catalog/Shared/History · reports | `/rules`, `/rules/{catalog,shared,history}`, `/reports` | `rules`, `reports` |
Mọi nhóm dùng thêm `common` (nhãn trạng thái, độ mới) và `shell` (thanh mở collection) khi cần.

**Thứ tự luồng** (cho "Xem thêm", phase 11 tự sinh): `sources → dashboard → collections → collection-detail → product-detail`; nhánh phụ: `season → season-detail`, `mismatches`, `image-check`, `reports`, `rules`, `settings` (mỗi nhánh phụ "trước" = `dashboard`).

### 2. Bố cục cố định một trang con (id = neo URL; thứ tự không đổi; mục rỗng → nháp ghi "không có", trang thật bỏ)
0. `head` — `title` (h1 "Hướng dẫn: <tên màn>", tên màn lấy bằng khoá) + `description` (1 câu, theo §9).
1. `purpose` — **Màn này để làm gì**: 2–3 câu: để làm gì, khi nào vào, đến từ đâu / đi tiếp đâu.
2. `blocks` — **Các khối trên màn**: mỗi khối/Panel một dòng: tên đúng trên màn + nó cho biết gì.
3. `columns` — **Các cột trong bảng**: mỗi bảng một nhóm (h3 tên bảng), mỗi cột: ý nghĩa + lấy từ đâu/tính thế nào.
4. `controls` — **Nút, bộ lọc, ô tích, menu**: bấm thì xảy ra gì, khi nào dùng, khi nào bị khoá.
5. `numbers` — **Con số và nhãn được tính thế nào**: số đếm, huy hiệu, độ mới, "(đã cũ)" — lời thường, có ngưỡng.
6. `states` — **Những tình huống có thể gặp**: rỗng, chưa quét, dữ liệu cũ, bị khoá, lỗi → thấy gì · làm gì.
7. `related` — **Xem thêm**: tự sinh từ thứ tự luồng ở trên; nháp không viết.
Trang `rules`: `head` + `purpose` chung, rồi một h2 mỗi thẻ (`product-types`, `catalog`, `shared`, `history`), mục 2–6 là h3 trong thẻ; sự cố chung cả 4 thẻ đặt một lần ở `states` cuối trang.

### 3. Mẫu file nháp (mọi nhóm dùng y hệt)
```
# Nháp trang con hướng dẫn — nhóm <X> (vi)
- **Trạng thái:** Nháp | Duyệt <ngày> (+ chỗ người dùng sửa)
- **Nguồn:** commit `<sha>` của pdp-audit-web; file đang sửa dở (nếu có)
- **Độ dài:** <slug>: ~N âm tiết (≈ M phút) · … (mục tiêu ≤ 1.500/trang con)

## <slug> — <tên màn đúng trên giao diện>
### <head | purpose | blocks | columns[: <tên bảng>] | controls | numbers | states>
| Mục (id) | Nhãn UI (khoá) | Chữ người đọc thấy (vi) | Link tới | Đối chiếu |
|---|---|---|---|---|
| scanButton | `collectionDetail.actions.scan` | Quét mọi sản phẩm trong collection theo quy tắc hiện tại; mỗi sản phẩm khoảng 1 giây. | — | `messages/vi/collection-detail.json:9`; `components/features/shared/job-launcher.tsx:31-36` |

## Câu hỏi cho người duyệt (Q1…)   ← câu có "?" ở cột Đối chiếu
## Cố ý bỏ                          ← khối/cột/nút có trên màn mà không viết, kèm lý do
```
- **Mục (id)**: camelCase, duy nhất trong trang con (`scanButton`, `colLastScan`); thành khoá `guideScreen<Slug>.<mục>.<id>`.
- **Nhãn UI (khoá) — khoá**: khoá đầy đủ `<namespace>.<đường dẫn>` trong `messages/vi/*.json` đang hiện đúng tên đó (namespace theo `messages/vi/index.ts`, vd `listing.columns.review`). Phase 11 render tên bằng khoá này (`t(key)`), nên cột "Chữ người đọc thấy" **không lặp lại tên** — chỉ phần giải thích đứng sau tên. Khoá có đối số ICU (`{shown}`, `{n}`) → ghi thêm giá trị mẫu: `collectionDetail.actions.doneAllPass {shown: 5}`. Không có khoá (khối không tên, số tự tính) → `—`.
- **Chữ người đọc thấy**: ≤ 2 câu/dòng (`numbers` ≤ 3). Tên UI khác nhắc giữa câu viết `<b>…</b>` đúng từng ký tự với giá trị trong `messages/vi` (test phase 11 bắt), và ghi khoá của nó trong ngoặc ở cột Đối chiếu.
- **Link tới**: route thật (`/sources#odoo-upload`) hoặc trang con khác (`/guide/collection-detail#columns`); không có → `—`.
- **Đối chiếu**: `file:dòng` tính từ `pdp-audit-web/`, ưu tiên E2E (`tests/e2e/x.spec.ts` + tên test). Mỗi câu một nguồn trở lên; không có bằng chứng → bỏ câu, hoặc ghi `?` và đưa vào "Câu hỏi cho người duyệt".

### 4. Luật chữ (phase 02 + người dùng 02/12)
- **Người đọc:** Vi (vận hành, không rành kỹ thuật) và người mới. Viết như nói với đồng nghiệp: câu ngắn, chủ động, tiếng Việt tự nhiên, không văn dịch ("Bấm X để…", không "Việc bấm X sẽ giúp…").
- **Ít tiếng Anh:** chỉ giữ tên có thật trên màn (Dashboard, Collections, Done, Jobs, PASS…) và lý do/văn bản quy tắc (app giữ tiếng Anh). Không thêm từ Anh khác khi có từ Việt.
- **Cấm trong chữ hướng dẫn:** tên file/thư mục, lệnh, đường dẫn máy, khái niệm code (API, JSON, DB, cache key, job id, enum…), mã lỗi (trừ chữ có thật trên màn như "HTTP 429"); "Python", "1:1", ".bat", "cửa sổ đen"; mọi câu nói app khởi động/chạy ở đâu. Người hỗ trợ gọi là "lập trình viên".
- **Tên nút/cột/bộ lọc:** đúng từng ký tự như `messages/vi/*.json`, luôn kèm khoá (cột "Nhãn UI (khoá)" hoặc ngoặc ở Đối chiếu). Không tự đặt tên khác, không viết hoa/thường khác.
- **Số:** ngưỡng (24 giờ, 14 ngày, 50 MB…) viết bằng chữ số + đơn vị tiếng Việt, đối chiếu tới dòng code chứa số đó.
- **Soát trước khi gửi duyệt** (tìm chuỗi trong cột "Chữ người đọc thấy"): `Python`, `1:1`, `.bat`, `cửa sổ`, `npm`, `.ts`, `.json`, `.xlsx`/`.csv` (trừ khi đúng chữ trên màn), `/` đầu lệnh, `localhost`, `API`, `DB`.

### 5. Chống lệch nội dung so với giao diện
| Cách | Bắt được | Làm ở |
|---|---|---|
| Tên nút/cột/bộ lọc render từ **khoá UI có kiểu** (cột "Nhãn UI (khoá)") | đổi tên → hướng dẫn tự đổi; xoá khoá → `typecheck` đỏ | 11 |
| Test `guide-bold-names-match-ui`: mọi `<b>…</b>` trong `guide*` vi phải trùng một giá trị ở `messages/vi` (đối số ICU = ký tự đại diện) | tên chép giữa câu bị đổi bên UI | 11 |
| Test `guide-screens-coverage`: mọi `page.tsx` dưới `app/(pages)` (trừ `guide/**`, `products/page.tsx` chỉ chuyển trang) có slug; mọi mục bản đồ màn có trang con; mọi khoá `*.columns.*` của namespace trang có dòng ở `columns` tham chiếu (danh sách miễn có lý do) | màn mới không có hướng dẫn; cột mới chưa giải thích | 11 |
| §9 bước 6 mở rộng: phase trang đổi khối/nút/ngưỡng/trạng thái thì sửa `guide-screen-<slug>.json` cùng commit | ngưỡng số, hành vi | 11 (chủ chữ §9 bước 6 theo plan.md) |

## Related Code Files
Không file app. Chỉ file này + `plan.md`. Không sửa `page-phase-procedure.md` (§9 bước 6 thuộc phase 11).

## Implementation Steps
1. Ghi quyết định 02/12 từ plan.md vào đây. ✔
2. Khoá bảng slug, bố cục, mẫu nháp, luật chữ, chống lệch theo quyết định (không đổi câu 2, 3 so với đề xuất). ✔

## Todo List
- [x] Người dùng chốt câu hỏi mở 1–6 (plan.md 02/12)
- [x] Ghi quyết định; khoá khung cho 07–10

## Success Criteria
Bốn phiên nháp 07–10 có thể chạy song song chỉ với file này + file phase của mình, không hỏi lại bố cục.

## Scope Contract
- **Changed**: chữ plan. **Impacted**: 07–13. **Will verify**: người dùng đọc. **Deliberately skipped**: test — không code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| 4 nhóm viết lệch giọng/độ sâu | M | M | Mẫu bảng + giới hạn câu cố định; 11 soát chéo khi nhập |
| Trang con quá dài, Vi không đọc | M | M | ≤ 1.500 âm tiết; mục lục neo theo h2; người dùng cắt khi duyệt |
| Khoá UI đổi giữa lúc nháp và lúc dựng | M | L | Typecheck + test tên đậm bắt; 11 soát lại số dòng |
| Cây làm việc có sửa dở của phiên khác → số dòng lệch | M | L | Đầu file nháp ghi commit + file đang sửa dở; 11 soát lại |

## Security Considerations
Không ghi đường dẫn dữ liệu, máy chủ, mật khẩu, tên người ngoài người dùng đã cho phép.

## Next Steps
07–10 song song; 11 sau khi nhóm A duyệt.
