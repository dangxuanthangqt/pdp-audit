# Phase 01 — Nền next-intl, kho messages theo namespace, test khớp khoá

## Context Links
- next-intl: https://next-intl.dev/docs/getting-started/app-router/without-i18n-routing · https://next-intl.dev/docs/workflows/typescript · https://next-intl.dev/blog/next-intl-4-0 (ESM-only, provider thừa hưởng messages/formats, TS ≥ 5). npm `next-intl@4.16.2` peer `next ^12…^16`, `react ^19`.
- Next 16 trong repo: đọc `node_modules/next/dist/docs/` phần server actions + `cookies()` trước khi viết (`AGENTS.md`).
- App: `app/layout.tsx`, `next.config.ts`, `vitest.config.ts`, `vitest.required.ts`, `tests/helpers/render-server-page.ts`, `components/features/settings/load-settings.ts:40` (cách lấy múi giờ).
- Plan UI: [plan.md](../261201-1558-evondevkit-ui-ux-redesign/plan.md) (sở hữu `app/layout.tsx`).

## Overview
P2 · pending · 6h · **blockedBy UI phase 02** (commit). Song song được với UI 03. Dựng hạ tầng, chưa trích chữ nào ngoài mô tả metadata của layout. Người dùng không thấy gì đổi.

## Key Insights
- Không định tuyến theo locale: `i18n/request.ts` + `createNextIntlPlugin` + `cookies()`. Layout đã động (`rateLimitBanner()` gọi `connection()`), nên đọc cookie không làm mất trang tĩnh nào.
- `next-intl/server` chỉ chạy dưới điều kiện `react-server`; Vitest (node + jsdom) không có → `getTranslations` sẽ ném lỗi trong test trang. Cần lớp nạp tiếng Việt cho test (setup file) để ~68 file test giữ nguyên.
- 32 file test dùng `@testing-library/react` + `render-server-page.ts` render trực tiếp: không có provider → `useTranslations` ném lỗi. Cùng lời giải: setup file thay `next-intl`/`next-intl/server` bằng bản dùng `createTranslator` thật trên messages `vi` thật.
- Tách messages mỗi namespace một file JSON, tạo sẵn đủ 17 namespace (rỗng `{}`) và `index.ts` hai bên ngay phase này → các phase sau chỉ sửa file namespace của mình, không ai đụng `index.ts`.
- Kiểu khoá: `AppConfig.Messages = typeof vi`; `en/index.ts` `satisfies` cùng kiểu → thiếu khoá EN là lỗi typecheck; test khớp khoá bắt thêm khoá thừa, giá trị rỗng, lệch tham số ICU.
- Định dạng: chỉ hai chỗ `toLocaleString('en-US')` (`stat-tile.tsx` → i18n 02, `prepare-step.tsx` → UI 08 §8). Phase này chỉ tạo `formatInteger`. `lib/db/time.ts` không đụng.

## Requirements
- Chức năng: `resolveLocale(cookie)` → `'vi' | 'en'` (thiếu/lạ → `vi`, không xét Accept-Language); `setLocaleAction(locale)` (server action) kiểm allowlist rồi đặt cookie `NEXT_LOCALE` (`path=/`, `sameSite=lax`, `httpOnly`, 1 năm); `<html lang={locale}>`; `NextIntlClientProvider` bọc cây; `generateMetadata` của layout đọc mô tả từ `shell.metadata.description`; `timeZone` trong request config = `PDP_TIMEZONE` hoặc múi giờ máy (cùng cách `load-settings.ts`) để next-intl không cảnh báo.
- Phi chức năng: không đổi URL, `proxy.ts`, API; build + E2E tiếng Việt xanh không sửa; file code < 200 dòng, kebab-case.

## Architecture
```
request → proxy.ts (Host) → RootLayout
  i18n/request.ts: cookies().get('NEXT_LOCALE') → resolveLocale → messages/<locale>/index.ts → {locale, messages, timeZone}
  RootLayout: getLocale() → <html lang> → NextIntlClientProvider (thừa hưởng) → AppShell → trang
  Server Component: await getTranslations('ns')   Client Component: useTranslations('ns')
Đổi ngôn ngữ (i18n 02): <form action={setLocaleAction}> → cookies().set → Next dựng lại route → lang + chữ mới
Test (Vitest): setupFiles → next-intl / next-intl/server = createTranslator({locale:'vi', messages: vi thật})
```
Namespace (file `messages/{vi,en}/<file>.json` → khoá): `common` · `shell` · `errors` (i18n 02) · `dashboard` (UI 04) · `collections`, `collection-detail`→`collectionDetail`, `listing`, `product-detail`→`productDetail` (UI 05) · `season` (06) · `mismatches` (07) · `image-check`→`imageCheck` (08) · `sources`, `settings` (09) · `rules`, `reports` (UI 10; `rules` có thể do phase 07 quy tắc mở trước) · `odoo-values`→`odooValues` (phase 07 quy tắc, banner dashboard) · `guide` (plan hướng dẫn `261201-2156` phase 04, thêm 01/12).

## Related Code Files
- Tạo: `i18n/locale-config.ts` (`LOCALES`, `DEFAULT_LOCALE`, `LOCALE_COOKIE`, `isLocale`, `resolveLocale`), `i18n/request.ts`, `i18n/set-locale-action.ts` (`'use server'`), `i18n/next-intl-app-config.d.ts` (augment `AppConfig`), `i18n/format-integer.ts`; `messages/vi/index.ts`, `messages/en/index.ts`, 17 × 2 file JSON; `scripts/i18n/vietnamese-literal-scanner.ts` (TypeScript compiler API: chỉ chuỗi, template, JSXText, thuộc tính JSX; bỏ chú thích), `scripts/i18n/find-vietnamese-literals-cli.ts`; `tests/helpers/i18n/use-vietnamese-messages.ts`; `tests/unit/i18n/message-catalog-parity.test.ts`, `tests/unit/i18n/locale-resolution.test.ts`, `tests/unit/i18n/vietnamese-literal-scanner.test.ts`; `docs/i18n.md`.
- Sửa: `package.json` (+`next-intl 4.16.2` (ghim đúng bản, người dùng 02/12), script `i18n:scan`), `package-lock.json`, `next.config.ts` (bọc plugin, giữ `serverExternalPackages`, `images`), `app/layout.tsx` (lang, provider, `metadata` → `generateMetadata`; không đụng khối font), `vitest.config.ts` (thêm setup file vào `setupFiles`), `vitest.required.ts` (+`'tests/unit/i18n/**/*.test.ts'`).
- Không đụng: `proxy.ts`, `lib/db/time.ts`, mọi thư mục cấm, test hiện có.

## Implementation Steps
1. **Spike (≤1h, bỏ nếu hỏng thì dừng báo):** cài `next-intl@^4.16.2`, thêm plugin + `i18n/request.ts` tối thiểu, `T=bui; npm run ${T}ld` (Turbopack mặc định Next 16) và `npm run dev` mở `/`. Hỏng → BLOCKED, ghi lỗi; không hạ Next, không đổi thư viện.
2. `i18n/locale-config.ts` + `resolveLocale`; `i18n/request.ts` (`getRequestConfig`: cookie → locale → `(await import(`../messages/${locale}/index.ts`)).default`, `timeZone`).
3. `messages/{vi,en}/*.json` rỗng + `index.ts`; `shell.json` có `metadata.description` (vi = chuỗi hiện ở layout; en = "Checks lovepop.com product pages against Odoo data."). Augment `AppConfig` (`Locale`, `Messages`).
4. `set-locale-action.ts`: nhận `FormData` hoặc chuỗi, `isLocale` sai → bỏ qua (không ném, không đặt cookie); đúng → `(await cookies()).set(...)`. Không `redirect`, không nhận URL.
5. `app/layout.tsx`: `const locale = await getLocale()`; `<html lang={locale}>`; bọc `<NextIntlClientProvider>` ngoài `ToastProvider`; `generateMetadata` giữ `title` như cũ.
6. `format-integer.ts`: `new Intl.NumberFormat('en-US').format(n)` dùng chung cho cả hai locale (quyết định 2 ở plan.md) — một chỗ đổi khi người dùng chọn khác.
7. Test setup `use-vietnamese-messages.ts`: `vi.mock('next-intl', importOriginal)` → `useTranslations`/`useLocale`/`useFormatter` dựa `createTranslator`/`createFormatter` với `vi`, `NextIntlClientProvider` = trả `children`; `vi.mock('next-intl/server')` → `getTranslations`, `getLocale`, `getFormatter` tương tự. Kiểm mock trong setup áp cho mọi file (Vitest 5); không áp → dùng `resolve.alias` trỏ tới shim, `createTranslator` lấy từ `use-intl` (thêm devDependency ghim cùng bản next-intl dùng). Không sửa `render-server-page.ts` nếu setup đủ.
8. Test: `message-catalog-parity` (tập khoá phẳng vi == en; mọi giá trị là chuỗi không rỗng; tham số ICU `{x}` hai bên trùng; mỗi namespace trong `index.ts` có file); `locale-resolution` (`undefined`, `''`, `'fr'`, `'EN'` → vi; `'en'` → en; action với giá trị lạ không đặt cookie — gọi hàm thuần tách khỏi `cookies()`); `vietnamese-literal-scanner` (bắt `'Lỗi'`, JSXText, template; bỏ qua chú thích, `import`).
9. `scripts/i18n/*` + `npm run i18n:scan -- <đường dẫn>` in `file:dòng: chuỗi`, mã thoát 1 khi có.
10. `docs/i18n.md` (< 120 dòng): thêm chữ thế nào (server/client), bảng namespace → chủ, luật (không ghép chuỗi, số nhiều bằng ICU, khoá camelCase theo ý nghĩa không theo câu, en cùng commit, không dịch dữ liệu), định dạng (quyết định 2), test setup, `i18n:scan`.
11. Kiểm chứng (mục Success) → commit `feat(i18n): next-intl foundation with cookie locale and message catalogs`.

## Todo List
- [ ] Spike build/dev Next 16 + plugin
- [ ] locale-config, request config, server action, layout
- [ ] 34 file messages + index + kiểu `AppConfig`
- [ ] `formatInteger`, scanner + CLI
- [ ] Setup test tiếng Việt; 3 test mới; `vitest.required.ts`
- [ ] `docs/i18n.md`; kiểm chứng; commit

## Success Criteria
`npm run typecheck && npm run lint && npm test` mã 0 (test hiện có không sửa dòng nào); `T=bui; npm run ${T}ld` mã 0; `E2E_PYTHON_DB=<snapshot> npm run test:e2e` đủ spec mã 0; `curl -s http://127.0.0.1:3000/ | grep '<html lang="vi"'` khớp; cùng lệnh với `-H 'Cookie: NEXT_LOCALE=en'` → `lang="en"`, `NEXT_LOCALE=xx` → `lang="vi"`; xoá một khoá trong `en/shell.json` → typecheck và test parity cùng đỏ (thử rồi hoàn lại).

## Scope Contract
- **Changed**: thêm phụ thuộc next-intl, plugin trong `next.config.ts`, layout gốc (lang/provider/metadata), setup test chung, test mới, script quét.
- **Impacted**: mọi route (layout + plugin bọc build), mọi test render component (setup chung), build, server action mới (giao diện công khai nhỏ: ghi cookie).
- **Will verify**: `npm test` đủ (setup chung chạm mọi file test render — fail open); build; E2E đủ (layout bọc mọi luồng); curl `lang` 3 ca; test thuần cho `resolveLocale`/allowlist của action.
- **Deliberately skipped**: parity Python riêng (`npm test` đã gồm phần bắt buộc; `lib/**` không chạm, `git diff --name-only -- lib app/api worker` rỗng); axe EN (chưa có chữ EN — phase 03).

## Risk Assessment
| Rủi ro | K | A | Đối sách |
|---|---|---|---|
| Plugin next-intl lệch Turbopack/Next 16.4 | L | H | Spike bước 1 trước mọi việc; hỏng → BLOCKED, không vá vòng |
| `vi.mock` trong setup không áp toàn cục → 32 file test đỏ | M | H | Phương án dự phòng alias + shim (bước 7); không sửa test |
| Provider thừa hưởng toàn bộ messages → JS client to | L | L | Kho ~800 dòng, chỉ một locale gửi xuống; đo build output, > 50 KB thì chọn namespace cho client |
| Server action bị gọi từ nơi lạ đặt locale | L | L | Next kiểm Origin cho action + proxy Host; giá trị allowlist; tác động chỉ là ngôn ngữ |
| Giẫm `app/layout.tsx` với UI 01/02 | M | M | Chỉ chạy sau commit UI 02; chỉ sửa 3 chỗ; rebase lên `main` |

## Rollback
`git revert` commit phase (trước khi có trang nào được trích). Sau đó: xem Rollback ở plan.md.

## Security Considerations
Cookie `httpOnly`, `sameSite=lax`, chỉ hai giá trị; action không nhận URL/redirect; không `dangerouslySetInnerHTML` (chuỗi dịch hiển thị như text, rich text dùng `t.rich` với thẻ khai báo).

## Next Steps
i18n 02 (chờ thêm UI 03). Báo plan quy tắc: từ commit này, phase 07 kia viết chữ mới qua `messages/{vi,en}/{rules,odoo-values}.json`.
