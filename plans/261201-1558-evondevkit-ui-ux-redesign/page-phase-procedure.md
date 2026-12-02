# Quy trình chung cho phase trang (04–10)

Mỗi phase trang làm đúng các bước này; file phase chỉ ghi phần riêng (route, file sở hữu, spec E2E, rủi ro). Chạy ở **main session**: skill dừng chờ người dùng ở cổng `ok` / `bỏ N`.

## 1. Trước khi chạy skill
1. `git status` sạch phần mình; không `git add -A` (cây làm việc còn file của plan quy tắc). `git pull --rebase` nếu có remote; luôn rebase lên `main` mới nhất.
2. Kiểm plan quy tắc: `git log --oneline -- components/features/{settings,season,collection-detail}` — phase 06 kia đã commit chưa (xem mục 6).
3. Dev server có dữ liệu (như phase 00): `PDP_DATA_DIR=<thư mục dev UI> npm run dev` → `http://127.0.0.1:3000` (guard Host chỉ nhận loopback). Không dùng DB thật của Vi.
4. Đọc `node_modules/next/dist/docs/` phần liên quan nếu đổi cấu trúc route/layout (`AGENTS.md`).

## 2. Lệnh mẫu
```
/evon:ui-ux dựng lại theo gu skill, bỏ style cũ: http://127.0.0.1:3000/<route>
Theo DESIGN.md: không giữ gì của theme cũ, dùng token và logo mới đã duyệt ở phase 01. Chỉ sửa file: <file sở hữu của phase>.
Component dùng chung đã chốt ở /design-system và phase 02–03: dùng lại, không dựng bản thứ hai,
không sửa components/{ui,shell,data-table,status,jobs,media} hay components/features/shared;
lỗi nằm ở đó thì ghi thành một dòng riêng trong bảng, không sửa.
Nghiệp vụ giữ 1:1: không đổi handler, props, loader load-*.ts, read model, API, câu chữ,
role / aria-label / heading / tên bảng mà tests/e2e dùng. Hợp đồng hành vi theo docs/design-system.md.
Chỉ chế độ sáng, không dark mode, không chạy --dark. Màn có bảng: chạy --stress.
```

## 3. Cổng và dựng
- Skill: audit (`audit.sh`) → probe "trước" → bảng dòng ✓ chọn sẵn (Hỏng, Lệch hệ, Cấu trúc, Gọn, Gu). Người dùng trả lời `ok` hoặc `bỏ 3, 7`. Dòng Cấu trúc **bỏ bớt thông tin** không chọn sẵn; nội dung mất = vi phạm 1:1 → bỏ.
- Dựng → probe `--sweep` (+ `--stress`) tới khi danh sách `P` trống, tối đa ba vòng; mã còn lại ghi lý do vào commit message phần thân và báo cáo phase.
- Skill ghi `DESIGN.md` mục "Màn đã dựng" (một dòng/route).
- Dòng chạm component dùng chung: không sửa trong phase trang; gom vào báo cáo, sửa trong một commit `fix(ui-shared)` riêng **khi không phase trang nào khác đang mở**, chạy lại `tests/unit/ui` + spec của mọi route dùng nó.

## 4. Scope Contract (mẫu, phase ghi cụ thể)
- **Changed**: className/markup trong file sở hữu; không đổi props, state, handler, chữ.
- **Impacted**: test render trang (`tests/unit/pages/*` của route), spec E2E dùng route, axe.
- **Will verify**: typecheck + lint (biên dịch, JSX); `npx vitest run --config vitest.required.ts tests/unit/ui <test trang>` (hành vi component); E2E spec route + `accessibility.spec.ts` (luồng thật + axe trong Chromium); probe light/stress (dáng, tràn, tương phản); ảnh trước/sau.
- **Deliberately skipped**: parity, test quy tắc, worker, API — `git diff --name-only` chứng minh không chạm `lib/**`, `app/api/**`, `worker/**`, `load-*.ts`. Có chạm → chạy `npm test` đủ (fail open).

## 5. Kiểm chứng (lệnh)
```bash
npm run typecheck && npm run lint
npx vitest run --config vitest.required.ts tests/unit/ui <tests/unit/pages/…>
E2E_PYTHON_DB=<snapshot golden> npx playwright test tests/e2e/<spec>.spec.ts tests/e2e/accessibility.spec.ts
git diff --name-only ui-before-evon..HEAD -- lib app/api worker scripts   # phải rỗng
```
Ảnh: probe "sau" lưu `visuals/after/<route>/`, đặt cạnh `visuals/baseline/<route>/` (cùng khổ 375/768/1280/1920, light).

## 6. Tránh giẫm file với plan quy tắc
- Phase 06 kia đổi **chữ** ở `components/features/settings/settings-view.tsx`, `components/features/season/season-part-a.tsx`, `components/features/collection-detail/bubble-table.tsx` (và `load-settings.ts`, không thuộc plan này). Nếu 06 kia **chưa commit**: phase ở đây không sửa dòng chứa chữ đó (chỉ class/markup quanh nó); ai commit sau thì rebase, giữ chữ của 06 + class ở đây.
- Phase 07 kia thêm `components/features/dashboard/unknown-odoo-values-banner.tsx` + 1 dòng `app/(pages)/page.tsx`, sửa `tests/e2e/accessibility.spec.ts` (+3 URL). Bên sau rebase; file banner mới thuộc 07 kia.
- `docs/**` thuộc phase 08 kia: ở đây chỉ thêm dòng (append) vào `docs/parallel-run-log.md` và sửa `docs/design-system.md` ở phase 11.

## 7. Commit, báo Vi, rollback
- Một commit/route, conventional (`feat(ui): rebuild /collections in the evon style`), tác giả theo git config cục bộ, không nhắc AI. File code < 200 dòng (tách component nếu skill sinh dài).
- Giao cho Vi theo đợt, chỉ sau khi phase xanh: thêm một dòng `docs/parallel-run-log.md` (ngày, "UI", "—", "Giao diện <màn> đổi, nghiệp vụ không đổi (parity xanh, commit <sha>)", người) + nhắn Vi chỗ đổi chính của màn.
- Rollback: `git revert <sha>` của route; không ảnh hưởng route khác vì file tách rời.

## 8. i18n — trích chữ của trang (thêm từ plan `261201-1739-i18n-vietnamese-english`)
Chỉ chạy khi i18n 01 + 02 đã commit (`git log --oneline -- i18n messages`). Làm **sau** cổng dựng của skill, **commit riêng** (`feat(i18n): <route> strings through messages`) để revert dáng và chữ độc lập. Quy ước: `docs/i18n.md`.
1. Trích mọi chữ hiển thị, `aria-label`, `title`, `alt`, toast, confirm, trạng thái rỗng/tải/lỗi và `metadata.title` (→ `generateMetadata` + `getTranslations`) của file sở hữu vào namespace của phase: 04 `dashboard` · 05 `collections`, `collection-detail`, `listing`, `product-detail` · 06 `season` · 07 `mismatches` · 08 `image-check` · 09 `sources`, `settings` · 10 `rules`, `reports` (file `messages/{vi,en}/<namespace>.json`, đã tạo sẵn; không sửa `index.ts`, không sửa namespace phase khác).
2. Giá trị `vi` = chữ hiện tại từng ký tự (E2E/test dùng tên tiếng Việt, không sửa spec). Viết `en` cùng commit. Số nhiều/câu có số dùng ICU; số qua `formatInteger` (08: thay `toLocaleString('en-US')` ở `prepare-step.tsx`).
3. **Không dịch**: lý do kiểm tra, tên/mã quy tắc, dữ liệu Odoo/sản phẩm, tiêu đề Excel, câu lỗi API trả về; không đổi `load-*.ts`, `lib/**`, `app/api/**`.
4. Kiểm: `npm run i18n:scan -- <file sở hữu>` 0 dòng; `npx vitest run --config vitest.required.ts tests/unit/i18n tests/unit/ui <test trang>`; spec E2E của route (tiếng Việt) xanh; ảnh 1280 + 375 với cookie `NEXT_LOCALE=en` cạnh ảnh "sau" (chữ Anh không tràn, không còn chữ Việt ngoài dữ liệu).
5. Scope Contract của phase thêm: **Changed** chữ → khoá + `en`; **Impacted** test khớp khoá; **Will verify** như bước 4.

## 9. Gợi ý theo trang (thêm từ plan `261201-2156-in-app-user-guide`)
Ngoại lệ có chủ đích với quy tắc "giữ câu chữ": chỉ áp cho `PageHeader.description` và `EmptyState.description/action`; tiêu đề giữ từng ký tự. Làm cùng commit chữ §8. Chỉ file sở hữu của phase.
1. PageHeader trang danh sách/trang chính: `description` 1–2 câu, ≤ 160 ký tự: trang để làm gì + bước tiếp. Trang chi tiết giữ `description` số liệu, không thêm gợi ý.
2. Chỗ rỗng (không dữ liệu, chưa quét, chưa nạp, lọc ra 0 dòng) dùng `EmptyState`: giữ `title` (test tìm theo tên); `description` nói vì sao rỗng và làm gì; `action` = một link tới bước tiếp **khi bước đó ở trang khác** (`Link` + `buttonVariants({ variant: 'secondary', size: 'sm' })`, không component mới). Lọc ra 0 dòng → chỉ câu "bỏ bộ lọc", không thêm link. Bảng/widget nhỏ: `action` chỉ khi bước tiếp rõ ràng.
3. Giọng: người vận hành không rành kỹ thuật; câu chủ động, động từ đầu câu; không tên file, lệnh, mã lỗi, khái niệm code (job được dùng vì giao diện đã gọi vậy); tên nút/trang viết đúng như trên giao diện.
4. Chữ qua next-intl, namespace của trang (§8); `en` cùng commit. Hành vi nói trong câu phải có thật trong code (không hứa tính năng chưa có).
5. Kiểm: test trang + spec E2E của route xanh không sửa kỳ vọng; `tests/unit/ui/page-header-description-guard.test.ts` (có từ plan hướng dẫn phase 04) xanh; link `action` mở đúng trang.
6. Câu mới của trang khác mô tả trong `/guide` (bản đồ màn) → sửa `messages/*/guide.json` (`guide.screens.<route>`) cùng commit, không để hai nơi nói khác nhau.
   Trang con `/guide/<màn>` (plan hướng dẫn phase 11, 02/12): phase trang đổi **khối, cột, nút/bộ lọc, ngưỡng số** (24 giờ, 14 ngày, 50 MB…), **cách đếm** hay **trạng thái** (rỗng, khoá, lỗi) → sửa `messages/{vi,en}/guide-screen-<slug>.json` (+ dòng trong `components/features/guide/screens/<slug>-guide-screen.ts` khi thêm/bỏ một mục) cùng commit. Tên nút/cột render từ khoá UI nên đổi chữ tự theo; tên chép giữa câu (`<b>…</b>`) do `tests/unit/ui/guide-bold-names-match-ui.test.ts` bắt; trang/cột mới chưa có hướng dẫn do `tests/unit/ui/guide-screens-coverage.test.ts` bắt (route mới → thêm vào `routes` trong `guide-screen-pages.ts`). Ngưỡng số và hành vi không test nào bắt: soát tay theo danh sách trên.
