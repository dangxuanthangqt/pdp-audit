# Phase 05 — Docs: README trỏ tới Hướng dẫn, log chạy song song

## Context Links
- `pdp-audit-web/README.md` (mục "Daily use", "Hướng dẫn cho Vi"), `docs/parallel-run-log.md` (quy tắc append của plan UI §7)

## Overview
P3 · pending · 0.5h · chờ phase 04. Cho người đọc README biết có trang Hướng dẫn trong app; báo Vi một dòng.

## Requirements
- README: "Daily use" thêm 1 dòng "**Hướng dẫn**: step-by-step guide inside the app (sidebar)"; "Dùng hằng ngày" (vi) thêm 1 dòng "Chưa rõ làm gì tiếp: mở mục **Hướng dẫn** ở thanh bên trái." Không chép lại nội dung hướng dẫn (DRY — một nguồn là `/guide`).
- `docs/parallel-run-log.md`: 1 dòng append (ngày, "UI", "—", "Thêm trang Hướng dẫn, nghiệp vụ không đổi (commit <sha>)", người).

## Related Code Files
Sửa: `README.md` (2 dòng), `docs/parallel-run-log.md` (1 dòng). Không đụng `docs/**` khác (thuộc plan quy tắc phase 08 / UI 11).

## Implementation Steps
1. Thêm 2 dòng README, 1 dòng log.
2. Commit `docs: point to the in-app guide`, tác giả `Hoàng Vi <tranhoangvi7401@gmail.com>`, không nhắc AI. Nhắn Vi chỗ có trang mới.

## Todo List
- [ ] README 2 dòng
- [ ] Log 1 dòng; commit; báo Vi

## Success Criteria
`git diff --stat` chỉ 2 file, +3 dòng; README hiển thị đúng (xem preview Markdown).

## Scope Contract
- **Changed**: 3 dòng docs.
- **Impacted**: không gì chạy.
- **Will verify**: đọc preview; tên mục khớp chữ nav thật ("Hướng dẫn").
- **Deliberately skipped**: mọi test, lint, build — chỉ docs.

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Giẫm dòng log với phase UI khác | L | L | Append, rebase |

## Security Considerations
Không.

## Next Steps
Plan xong. Sau này: lớp 3 (tour) nếu Vi vẫn lạc — plan riêng.
