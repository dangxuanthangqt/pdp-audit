# Phase 02 — Nháp nội dung hướng dẫn (vi), đối chiếu code, chủ dự án duyệt

## Context Links
- Nguồn: `pdp-audit-web/README.md` (mục "Hướng dẫn cho Vi"), `docs/spec/01…06-*.md`, `docs/business-rules/{SEASONS,IMAGE_DESC_CHECK,UI_SPEC}.md`, `docs/image-check/*`, `lib/ui/{status-meta,review-meta,nav-items}.ts`, các file trang dưới đây.
- [plan.md](plan.md) · quyết định 4 (người đọc không rành kỹ thuật).

## Overview
P2 · completed (duyệt 02/12) · 4h · không chờ gì (chỉ đọc code). Viết toàn bộ chữ tiếng Việt của `/guide` vào `guide-content-draft-vi.md` (thư mục plan này), mỗi câu có cột "đối chiếu" trỏ tới code/test chứng minh. Chủ dự án duyệt trước phase 04. Không viết `en` ở đây (phase 04).

## Key Insights
- Hành vi lấy từ code + E2E, không từ trí nhớ: E2E là bằng chứng mạnh nhất vì chạy luồng thật (`tests/e2e/*.spec.ts`).
- Tên nút/trang/nhãn phải viết đúng chữ trên giao diện (vd nav "Nguồn dữ liệu · Jobs", nhãn review "Ổn / Cần sửa / Đã sửa", "Chưa review"). Nhãn trạng thái lấy từ `STATUS_META`/`REVIEW_META` — phase 04 dùng lại khoá `common.status.*`, nháp chỉ cần phần giải thích.
- `/products` không có danh sách (chuyển sang `/collections`) → bản đồ màn ghi "mở sản phẩm từ một collection".
- `/rules` có 4 trang con từ plan quy tắc/UI 10, có thể chưa có khi viết nháp → ghi mục `/rules` chung + đánh dấu "chờ UI 10" cho phần trang con.
- Sự cố "app không chạy / cổng bận / setup" không xem được trong app → để README, hướng dẫn chỉ gồm sự cố thấy được trên giao diện.

## Requirements
Nháp có 4 phần + bảng đối chiếu. Mỗi mục ≤ 2–3 câu; tổng trang đọc xong < 5 phút.

### (a) Luồng hằng ngày — bước và đối chiếu
| Bước | Nội dung chính | Nút tới | Đối chiếu |
|---|---|---|---|
| 0 | Mở app: bấm đúp "Start PDP Audit.bat", để cửa sổ đen mở | — | README "Dùng hằng ngày" |
| 1 | Nạp file Odoo (.xlsx) mới nhất, theo dõi job tới khi xong | `/sources` | `components/features/sources/**`, `tests/e2e/odoo-upload.spec.ts`, `docs/spec/01-du-lieu-dau-vao.md` |
| 2 | Mở collection, quét / quét lại | `/collections` | `components/features/collection-detail/collection-actions.tsx`, `tests/e2e/collection-review.spec.ts` |
| 3 | Review từng dòng kiểm tra: Ổn / Cần sửa / Đã sửa + ghi chú; chọn nhiều dòng để review hàng loạt | (trong collection) | `lib/ui/review-meta.ts`, `components/status/review-status-select.tsx`, `components/data-table/bulk-action-bar.tsx`, `components/features/shared/autosave-note*`, `docs/spec/05-ket-qua-review-va-done.md` |
| 4 | Đánh dấu sản phẩm Done; Undo được; web đổi sau Done thì tự mở lại | (trong collection) | `components/features/listing/product-header-cells.tsx` (`ProductDoneCell`, "Đã đổi từ khi Done"), `tests/e2e/done-reopen.spec.ts` |
| 5 | Xuất Excel | `/collections`, `/` ("Xuất Excel mọi collection đã quét") | `components/features/shared/excel-download-link.tsx`, `tests/e2e/export.spec.ts` |
Luồng phụ (mỗi luồng 1–2 câu + nút): Season `/season` (`components/features/season/**`, `docs/business-rules/SEASONS.md`) · Kiểm tra ảnh `/image-check` (`components/features/image-check/**`, `docs/image-check/*`, `tests/e2e/image-check.spec.ts`) · Sản phẩm lệch nguồn `/mismatches` (`components/features/mismatches/**`, mô tả trang) · Báo cáo `/reports` (`app/(pages)/reports/page.tsx`, `components/features/rules-reports/*`) · Quy tắc chỉ xem `/rules` (`rules-page-state.ts`) · Cài đặt/Sao lưu `/settings` (`components/features/settings/**`, `tests/unit/pages/rate-limit-banner-and-backup.test.ts`).

### (b) Bản đồ màn
Một dòng/route: để làm gì · khi nào vào. Route: `/`, `/collections`, `/collections/[handle]`, `/products/[handle]`, `/season`, `/season/[slug]`, `/mismatches`, `/image-check`, `/reports`, `/rules` (+ trang con nếu có), `/sources`, `/settings`. Đối chiếu: `app/(pages)/**/page.tsx` + `description` hiện có của `PageHeader`.

### (c) Giải thích nhãn
- Kết quả kiểm tra: Đạt, Lỗi, Kiểm thủ công, Thiếu tham chiếu, Bỏ qua, Chờ xử lý (`lib/ui/status-meta.ts`; nghĩa từ `docs/spec/02…04`, `lib/checks/model.ts` chỉ đọc).
- Review: Ổn, Cần sửa, Đã sửa (chờ lần quét sau, không ai phải làm gì), Chưa review (`lib/ui/review-meta.ts`).
- Done / mở lại sau Done (`product-header-cells.tsx`).
- Độ mới dữ liệu: "chưa có dữ liệu", "(đã cũ)": Odoo cũ sau 14 ngày, lịch lễ sau 7 ngày, mặc định 24 giờ (`components/status/data-freshness.tsx`, `components/features/dashboard/data-age-bar.tsx`).

### (d) Sự cố thấy trên giao diện
| Thấy gì | Làm gì | Đối chiếu |
|---|---|---|
| Băng "lovepop.com đang chặn công cụ (HTTP 429)" | Quét offline hoặc đợi rồi thử lại; không quét ở tool Python cùng lúc; "Xem log" | `components/features/sources/rate-limit-banner.tsx` (cửa sổ 1 giờ), README |
| Báo lỗi quy tắc / nút chạy job bị khoá | Mở Quy tắc xem chi tiết, báo người bảo trì | `components/features/shared/rule-status.tsx` (`RuleProblemNotice`, `jobDisabledReason`) |
| Trang Quy tắc báo bản nhập lỗi, đang dùng bản cũ (RULES_STALE) | Vẫn dùng được với quy tắc cũ; báo người bảo trì | `components/features/rules-reports/rules-page-state.ts` |
| Job thất bại | Đọc dòng kết quả, chạy lại; lặp lại thì báo | `components/jobs/job-result-block.tsx`, `lib/ui/job-snapshot.ts` |
| Dữ liệu Odoo "(đã cũ)" / "chưa có dữ liệu" | Nạp file Odoo mới ở Nguồn dữ liệu | `data-freshness.tsx`, `data-age-bar.tsx` |
| "Không đọc được dữ liệu" | Tải lại trang; còn lỗi thì báo kèm câu lỗi | `components/features/shared/load-problem.tsx` |

## Related Code Files
Tạo: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-2156-in-app-user-guide/guide-content-draft-vi.md`. Chỉ đọc mọi file khác.

## Implementation Steps
1. Đọc nguồn ở Context Links + từng file đối chiếu trong bảng; câu nào không tìm thấy bằng chứng → bỏ hoặc ghi "?" để hỏi.
2. Viết nháp theo bố cục (a)–(d); mỗi câu kèm cột đối chiếu `file:dòng` hoặc tên test.
3. Đọc soát: không tên file/lệnh/khái niệm code trong chữ người đọc thấy (cột đối chiếu thì có); tên nút đúng giao diện hiện tại; có dấu đầy đủ.
4. Gửi chủ dự án duyệt; ghi "Duyệt <ngày>" + sửa đổi vào đầu file nháp.

## Todo List
- [ ] (a) luồng 6 bước + 6 luồng phụ
- [ ] (b) bản đồ 12+ route
- [ ] (c) nhãn
- [ ] (d) sự cố
- [ ] Soát giọng văn; chủ dự án duyệt

## Success Criteria
Mỗi câu có đối chiếu trỏ tới file/test có thật (`ls`/`grep` được); 0 câu "?" còn lại; chủ dự án ghi duyệt.

## Scope Contract
- **Changed**: một file nháp trong thư mục plan.
- **Impacted**: không gì trong app.
- **Will verify**: đối chiếu từng câu với code; chủ dự án đọc.
- **Deliberately skipped**: test — không chạm code.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Mô tả sai hành vi (nhớ nhầm) | M | H | Cột đối chiếu bắt buộc; ưu tiên E2E làm bằng chứng |
| Tên nút đổi khi UI 05–10 dựng lại | L | M | §3 plan UI giữ câu chữ; phase 04 soát lại trước khi nhập |
| Nội dung quá dài, Vi không đọc | M | M | Giới hạn câu/mục; chủ dự án cắt ở bước duyệt |

## Security Considerations
Không ghi đường dẫn dữ liệu, mật khẩu, máy chủ.

## Next Steps
Phase 04 chuyển nháp thành `messages/vi/guide.json` + `en`.
