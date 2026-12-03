# Phase 02 — UI + chuỗi vi/en + hướng dẫn

**Ưu tiên:** P2 · **Giờ:** 2h · **Trạng thái:** completed · Cần phase 01 · Plan: [plan.md](plan.md)

## File sở hữu
`components/features/sources/scan-job-form.tsx`, `components/features/collection-detail/collection-actions.tsx`, `components/features/shared/job-launcher.tsx`, `components/features/guide/guide-sections.ts` (chỉ khối 429 nếu nhắc offline), `components/features/guide/screens/{collection-detail,sources}-guide-screen.ts`, `messages/{vi,en}/{sources,collection-detail,guide,guide-screen-sources,guide-screen-collection-detail}.json`, test UI/guide tương ứng.

## Bước
1. `scan-job-form.tsx`: bỏ state `offline`, `Checkbox` + label `scan-offline`, `{ handle, offline }` → `{ handle }`; sửa comment ("online or offline"). Dồn lại bố cục hàng nút cho khỏi lỗ trống.
2. `collection-actions.tsx`: bỏ `JobLauncher` offline, `payload={{ handle }}` cho nút còn lại; sửa comment đầu.
3. `job-launcher.tsx`: bỏ icon `offline`/`WifiOff` nếu không còn ai dùng (grep trước).
4. Chuỗi vi + en (giữ hai ngôn ngữ cùng bộ khoá): xoá `sources.scan.offline`, `collectionDetail.actions.scanOffline`; sửa `actionsHint`, `sources` banner 429 (`body`: "… Kiểm tra sẽ thất bại; đợi rồi thử lại."), `guide.json` `step2b` (bỏ hẳn, hoặc đổi thành "khi lovepop.com chặn: đợi rồi thử lại, hoặc bấm Kiểm tra truy cập lovepop.com") và `blocked.action`; `guide-screen-sources` (`offlineBox`, `stBlocked`); `guide-screen-collection-detail` (`header` "ba nút" → hai nút, `scanOffline`, `sameJob` bỏ "(online hoặc offline)", `blocked429`).
5. Bỏ mục `scanOffline` / `offlineBox` khỏi hai file `*-guide-screen.ts`; nếu hướng dẫn đánh số/anchor theo thứ tự thì cập nhật.
6. KHÔNG sửa khoá `offline` của khối lỗi mạng (`guide.json` → `offline`, `rules-*.json`).
7. Chữ UI không nhắc "Python", "1:1", ".bat", "cửa sổ đen" (quy ước đã chốt).
8. Test: sửa `app-shell.test.ts`, `job-launcher-queue-warning.test.ts`, `shared-client.test.ts`, `pages-render-read-model.test.ts`, `open-route-and-loaders.test.ts` nếu còn dùng `offline`; chạy test đồng bộ khoá vi/en và test guide-screens (hai ngôn ngữ phải khớp khoá, mọi khoá nhãn trong `*-guide-screen.ts` phải tồn tại).

## Scope Contract
- **Changed:** 2 màn (Nguồn dữ liệu, chi tiết collection), `/guide` và trang con của 2 màn, chuỗi vi/en.
- **Impacted:** test khớp khoá i18n, ảnh chụp guide, thanh job (dùng `JobLauncher`).
- **Will verify:** vitest nhóm `ui`, `pages`, `guide`, i18n parity; mở thật 2 màn ở vi và en qua Playwright MCP xem bố cục hàng nút.
- **Deliberately skipped:** quy tắc/chấm điểm, backend (phase 01 đã test).

## Done khi
- Hai màn không còn ô/nút offline; vi và en cùng số khoá; không khoá mồ côi, không nhãn guide trỏ vào khoá đã xoá.
- `grep -rin "offline" components app messages` chỉ còn khối lỗi mạng của ô thử quy tắc và nhãn "không bán online".
