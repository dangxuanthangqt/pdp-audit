# Phase 10 — Spec nghiệp vụ, dev-setup, quét E2E + axe

## Context Links
- `pdp-audit-web/docs/spec/06-mo-rong-quy-tac.md` (§6.2–6.3 "CHƯA LÀM", §7 bảng cột "Mục tiêu", §12 quy trình), `docs/spec/README.md`
- `docs/dev-setup.md`, `docs/cutover-checklist.md`, `docs/parallel-run-log.md`, `README.md`
- `tests/e2e/{accessibility,rules-browser,odoo-upload}.spec.ts` + spec mới phase 04–09

## Overview
Priority P2 · 5h · pending. Đóng plan: docs khớp code, quét E2E + axe toàn bộ route mới, câu hỏi mở cho chủ dự án.

## Key Insights
- Spec 06 đang mô tả màn sửa là "mục tiêu, CHƯA LÀM" → chuyển thành hiện tại; Excel ghi rõ "không làm, dùng tệp JSON" (quyết định 8).
- Spec là tài liệu cho Vi đọc → không "Python", không "1:1" ở phần mới viết.

## Requirements
1. Spec 06: §6.3 → "Sửa trên màn hình" (đã có: thêm/sửa/xoá, nhập tệp, lỗi theo ô, xem trước tác động, hoàn tác, ghi chú danh mục, xác nhận giá trị Odoo); §7 cột "Mục tiêu" → "Hiện tại"; §12 quy trình đổi quy tắc qua màn hình/tệp; mục "Định dạng tệp quy tắc" ngắn trỏ tới `/guide/rule-file`.
2. `docs/dev-setup.md`: `rules:import` (cờ, exit code), sao lưu trước nhập/hoàn tác (thư mục, prefix), `db:rollback-rules` gỡ 0002, `PDP_APP_USER`, đặt lại xác nhận Odoo bằng tay.
3. `README.md`: 1 dòng tới `/guide/rule-file`. `docs/parallel-run-log.md`: 1 dòng giao tính năng cho Vi.
4. Quét: `npm run test:e2e` đủ (gồm 5 spec mới) + `accessibility.spec.ts` mọi route mới; `npm test` đủ; build (`T=bui; npm run ${T}ld`); guard chữ cấm + `no-hardcoded-vietnamese` của i18n xanh.
5. Bản Anh: ảnh 1280 + 375 với `NEXT_LOCALE=en` cho 5 route mới (không tràn).

## Architecture / Data flow
Không đổi code; chỉ docs + chạy kiểm.

## Related Code Files
- Sửa: `docs/spec/06-mo-rong-quy-tac.md`, `docs/dev-setup.md`, `README.md` (1 dòng), `docs/parallel-run-log.md` (1 dòng), `docs/spec/README.md` (nếu mục lục đổi), `tests/unit/rules/spec-and-catalog-in-sync.test.ts` chỉ khi test đó kiểm câu bị đổi (đọc trước).
- Không đụng: code ứng dụng (lỗi phát hiện → mở lại phase chủ).

## Implementation Steps
1. Đọc spec 06 + đối chiếu từng câu với route/API thật (bảng đối chiếu trong báo cáo phase).
2. Sửa docs; chạy test liên quan docs (`spec-and-catalog-in-sync`).
3. Quét E2E + axe + build + guard; ghi kết quả.
4. Chủ dự án/Vi duyệt; trả lời câu hỏi mở.

## Todo List
- [ ] Spec 06 cập nhật
- [ ] dev-setup, README, log chạy song song
- [ ] Quét E2E + axe + build + guard
- [ ] Ảnh bản Anh
- [x] Câu hỏi mở được trả lời (mục "Quyết định")

## Success Criteria
- `npm test`, `npm run test:e2e`, build xanh; axe 0 serious/critical mọi route mới; guard xanh.
- Không còn "CHƯA LÀM" cho phần đã làm trong spec 06; `grep -n "Python\|1:1"` trên đoạn mới viết = 0.

## Test matrix
| Lớp | Gì | Vì sao |
|---|---|---|
| Unit | `spec-and-catalog-in-sync` | Docs gắn với catalog |
| E2E + axe | toàn bộ | Hồi quy cuối, nhiều phase chạm `accessibility.spec.ts` |
| Build | Next production | Route mới biên dịch thật |

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Docs lệch code | M | M | Bảng đối chiếu câu ↔ code |
| E2E chập chờn do worker | M | L | Chạy lại 1 lần, ghi; chập chờn lặp → mở lỗi |

## Rollback
`git revert` commit docs.

## Security Considerations
Docs không chứa đường dẫn DB thật của Vi, không bí mật.

## Next Steps
Plan "Gỡ bỏ Python" (xoá phần còn lại sau quy tắc 09); plan "Giám sát dữ liệu web".

## Quyết định (chủ dự án 2026-12-02: "giữ theo đề xuất của plan")
1. Hoàn tác khi đã có bộ sau đụng cùng đơn vị: **từ chối**, nêu tên bộ chặn; không hoàn tác chọn lọc.
2. Hoàn tác sau bộ `upgrade`: **giữ chặn**.
3. Xem trước tác động > 60 s: **giới hạn theo collection có sản phẩm thuộc hồ sơ bị đổi** (không lấy mẫu).
4. "Lần quét gần nhất" = **mọi sản phẩm có kết quả kiểm tra**.
5. Sửa tay **không sao lưu** (lịch sử + hoàn tác đủ); nhập tệp và hoàn tác vẫn sao lưu.
6. Chữ cũ trong dữ liệu: **đã xong** (commit `14369ef`): nguồn `rules/catalog/*.yaml` + `rules-sync/annotations.yaml` dùng "Quy tắc gốc" / "File quy tắc gốc" / "<file>.yaml", lý do "Đồng bộ từ file gốc…"; bộ thay đổi cũ trong lịch sử giữ nguyên.
7. Ghi chú danh mục: **chỉ giữ lần sửa cuối** (không lịch sử riêng).
8. Excel: **ngoài phạm vi**; mở lại nếu Vi thấy JSON khó dùng sau 2–3 lần nhập thật.
9. Giới hạn cỡ tệp **2 MB** (đo lại bản xuất thật ×5 khi làm 02).
10. Tên người sửa trên web **cố định qua `PDP_APP_USER`** (mặc định "Vi").
