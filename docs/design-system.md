# Design system (phases 07 and 08)

UI shell and shared components for PDP Audit (built in phase 07; the page work of phase 08 added full-width rows, the FilterBar toggle, named breadcrumbs, the banner slot, job results and the note autosave flush, all noted below). Direction: **Minimalism & Swiss**, density 8 (dense dashboard, 8-32 px spacing), variance 3, motion 2.
Colours come only from `styles/tokens.css` (lovepop.com palette, light + dark). The UI Pro Max default palette (slate + green) was rejected; only spacing, typography, motion and UX rules were taken from the skill.

## What the skill searches said (kept short)

| Query | Result used |
|---|---|
| `data table dashboard` `--stack nextjs` | No match in the nextjs stack file (retried with `data table`, still none). Fell back to general rules. |
| `data table bulk actions` `--stack shadcn` | Semantic table structure (header/body/row/cell), DropdownMenu for action lists. |
| `table virtualization filter` `--domain ux` | Tables sit in an `overflow-auto` wrapper; filter chips wrap instead of clipping. |
| `status badge accessibility` `--domain ux` | Badge label stays whole on one line (`whitespace-nowrap`); a changed status is announced as a complete phrase (`role="status"` + `aria-atomic`), never a bare number. |
| `admin dashboard` `--design-system` density 8, variance 3, motion 2 | Style Minimalism & Swiss; Fira Code / Fira Sans pairing; subtle hover 200 ms; scroll reveal skipped (not needed in a tool); reduced-motion required. Colours discarded. |

## Tokens and Tailwind wiring

- `styles/tokens.css` is a byte-for-byte copy of `design-system/pdp-audit/tokens.css`. Do not edit it here; change the source and copy again.
- `app/globals.css`: `@import 'tailwindcss'` then `@import '../styles/tokens.css'`.
  1. shadcn variables (`--background`, `--primary`, `--ring`, `--radius` ...) are aliases of the tokens.
  2. `@theme inline` exposes tokens as utilities: `bg-primary`, `text-muted-foreground`, `border-border`, `text-status-fail bg-status-fail-bg`, `rounded-button`, `font-heading`.
  3. Tailwind re-declares some names in `@layer theme` as `--color-x: var(--color-x)`. That is harmless because unlayered `tokens.css` always wins over layered CSS. `tests/unit/ui/compiled-css.test.ts` compiles the file and fails if that ever stops being true.
- No raw hex / `rgb()` / `hsl()` outside `tokens.css`: `tests/unit/ui/no-raw-hex.test.ts` scans `app`, `components`, `lib/ui`, `styles`, `tests/unit/ui`.
- Contrast is proven from the token values, not by eye: `tests/unit/ui/status-contrast.test.ts` checks all 6 status pairs, 12 text pairs (4.5:1) and 2 non-text pairs (3:1) in light, `prefers-color-scheme: dark` and `data-theme="dark"`.
- Modal scrim uses `--lp-ink` (not theme-switched) so it stays dark in both themes (`bg-scrim/60`).
- Dark mode follows `prefers-color-scheme`; `data-theme="light|dark"` on `<html>` overrides it. There is no toggle yet (not in the phase scope).

## Typography (next/font, self-hosted at build)

| Role | Font | Subsets |
|---|---|---|
| Headings, buttons, nav brand | Montserrat (`font-heading`) | latin + vietnamese |
| Body, tables | Fira Sans (400/500/600) | latin + vietnamese |
| SKU, price, codes (`.num`, `code`) | Fira Code, tabular figures | latin only (Google ships no Vietnamese subset for Fira Code; these values are ASCII) |

Verified in a browser: h1 resolves to Montserrat, body to Fira Sans, Vietnamese labels render with diacritics.

## Status semantics

`lib/ui/status-meta.ts`: PASS, FAIL, MANUAL, NO_REFERENCE, SKIPPED, PENDING -> Lucide icon + Vietnamese label + token pair. Never colour alone. FAIL uses `--status-fail-*`, not the brand red. Unknown statuses from data render neutrally with their raw text. Rule and reason text stays English (it is data); only UI labels are Vietnamese.

The status and review value lists have one definition each: `STATUSES` / `CheckStatus` and `REVIEW_STATUSES` / `ReviewStatus` in `lib/checks/model.ts`; `lib/ui/status-meta.ts` and `lib/ui/review-meta.ts` only add labels, icons and tones on top (the UI meta imports them, the read-model contract `lib/views/types.ts` builds its zod enums from them, the job status list is `lib/domain/job-status.ts`, an import-free module that `lib/db/schema/jobs.ts` re-exports, because importing the schema from client code would bundle drizzle-orm; a test also checks that the migration CHECK lists the same values). The label of `MANUAL` is "Kiểm thủ công". Review values (`OK`, `NEEDS_FIX`, `FIXED`, none) are labelled in `lib/ui/review-meta.ts`. `rule_wrong` is a separate flag added by phase 06 and is not modelled here.

## Components

| Area | Files | Notes |
|---|---|---|
| Primitives | `components/ui/{button,input,select,combobox,combobox-panel,checkbox,skeleton,dialog,drawer,toast,empty-state}.tsx` | Hand-written in shadcn style (new-york, Radix Dialog) on tokens. `components.json` is set so `shadcn add` later lands in the same place and uses `@/lib/ui/cn`. Native `<select>` for short fixed lists and `<input type=checkbox>` on purpose (free keyboard + screen reader support); `Combobox` (Radix Popover + cmdk) for long or data-driven lists (more than 8 options). |
| Shell | `components/shell/{app-shell,nav-sidebar,breadcrumbs,banner,page-header,rule-errors-panel}.tsx` | Skip link, 9 nav items, `banners` slot, one `<main id="main-content">`. Breadcrumbs are rendered by `PageHeader`, not the shell (see Breadcrumbs below). Sidebar from `lg`, collapsible menu below. |
| Status | `components/status/{status-badge,review-badge,review-status-select,data-freshness}.tsx` | |
| Data table | `components/data-table/{data-table,selection-column,sort-header,bulk-action-bar,filter-bar,data-table-features}.tsx` | TanStack Table v9 (sorting + selection features) + `@tanstack/react-virtual`. |
| Media / jobs | `components/media/image-lightbox.tsx`, `components/jobs/{job-progress,job-result-block,use-followed-job}.tsx` | |
| Logic | `lib/ui/{cn,search-normalize,status-meta,review-meta,nav-items,url-filters,use-url-filters,job-snapshot,job-result,listing-wire,relative-time}.ts` | |

### Contracts for phase 08/09

- **DataTable**: `columns` come from `createDataTableColumnHelper<Row>()`. Pass `getRowId` (stable id), `label` (accessible name), `enableSelection`. Selection is controlled with `rowSelection` + `onRowSelectionChange(state)` or kept internally. Rows are virtualised with **measured heights** (`@tanstack/react-virtual` `measureElement`): `rowHeight` (default 48) is only the minimum and the first guess for rows that were never rendered, a row with wrapped text, an image, a 44 px control or a note just grows and nothing is clipped (no `overflow-hidden`, no line clamp). Give images a fixed size or aspect ratio so a row does not change height when the image loads. Still < 200 DOM rows for 10,000 rows. Use `columnWidths` for fixed layout so columns do not jump while scrolling. Select-all selects every row, not only the rendered window. When `data` changes (filter, rescan) selected ids that no longer have a row are dropped and the pruned selection is reported through `onRowSelectionChange` (controlled or not), so the `BulkActionBar` count and its actions only ever cover rows that exist in `data`. **Two consequences for pages.** (1) Pruning also runs when `data` is momentarily empty (a refetch that returns `[]` before the rows arrive): the whole selection is dropped and not restored. Keep the previous rows on screen while loading (or show a skeleton over them) instead of passing `[]` in between. (2) Pass a **stable** `getRowId` (a module-level function or `useCallback`), not an inline arrow: its identity is a dependency of the pruning memo, so an inline one rebuilds the selected-id set on every scroll render. Measured row heights are cached per row id (`getItemKey`), so they follow a row through a sort or filter; that only holds if ids are unique and do not change between renders. Sorting is client-side on the rows you pass in; filtering lives in the URL (below), so the page must filter `data` itself from `searchParams`. **Full-width rows and row classes (phase 08):** `renderFullRow(row)` returns content for a row that spans every column after the selection checkbox (a group header, a "7 checks passed" line); return `undefined` for ordinary rows. The row is still measured, selectable and keyed like the others. `getRowClassName(row)` adds classes to a body row (a tint for group headers). Scroll containers are `relative`: without it a `sr-only` (absolutely positioned) label in a far-right cell escapes the clip and gives the whole page a horizontal scroll bar on a phone.
- **FilterBar**: needs a `<Suspense>` boundary around it in the page (`useSearchParams` opts the route out of static rendering otherwise and `next build` fails), e.g. `<Suspense fallback={<Skeleton className="h-11" />}><FilterBar fields={FIELDS} /></Suspense>`. `fields: FilterField[]` (`search`, `select` or `toggle`). A `toggle` is a checkbox that is on as `1` and absent when off (any other value in the URL is ignored); it needs no `options`. Values are written with `router.replace` (no history spam), `page` is reset on every change, foreign query keys survive, invalid select values in the URL are ignored. A `select` field with `searchable: true` renders the searchable `Combobox` (with "Tất cả" as the empty option) instead of the native `Select`; use it only for long or data-driven lists (today: listing `item`, `config`; rules history `unit`), keep short fixed lists native. Pass a module-level constant for `fields` (the hook memoises on it).
- **Combobox** (`components/ui/combobox.tsx`, list in `combobox-panel.tsx`): the searchable select for lists of more than 8 options or lists that come from data; short fixed lists stay on the native `Select`. Props: `value: string`, `onChange(value: string)` (a value, **not** a `ChangeEvent`), `options: {value, label}[]`, `placeholder`, `searchPlaceholder` (also the search box's accessible name), `emptyText` (one line, never echoes the query), `disabled`, `id`, `className`; any other prop, `aria-*` included, goes to the button. `id` sits on the button, so the existing `<label htmlFor>` names it. The "all" entry (`value: ''`) is an ordinary option the caller adds (FilterBar adds "Tất cả"); a form that needs a real choice passes no `''` option and starts with `value=""`: no option matches, so the button shows `placeholder` in the muted colour (report form Collection / Mùa: "Chọn collection…" / "Chọn mùa…"). Current uses: FilterBar `searchable` fields, report form Collection and Mùa, image-check prepare Collection, image-check import "File nhập". The button is `role="combobox"` with Radix's `aria-haspopup="dialog"` (the popup is a dialog holding the list) and `aria-controls` only while open, looks like the input and keeps the open look (border + ring) while the list is open; focus uses `focus-visible:`. Opens with click, Enter, Space or the arrow keys; focus moves to the search box; typing filters at once; arrows move, Enter picks and closes, Esc closes; focus returns to the button. Opening lights the chosen option and scrolls it into view; the search is empty at every opening. Matching is `filterOptions` in `lib/ui/search-normalize.ts`: case, accents and `đ` ignored ("giang sinh" finds "Giáng sinh"), label only, source order kept; cmdk runs with `shouldFilter={false}` so this is the single filter. The list is `max-h-83`, as wide as the button, portalled to `body`. cmdk renders its own `role="combobox"` search input, so while the list is open a page has two comboboxes; tests find the button by its label name. **Inside a Drawer / Dialog** the Popover is non-modal and its portal sits outside the modal's focus trap; none of the current uses are in a modal, so this is untested: if one is needed, make the Popover `modal` and give the content the same `onInteractOutside={keepModalOpenForToasts}` guard as Drawer (see Toast). It has no `name` and no hidden input, so it does not take part in native form submission: every current form submits from state; a future GET form needs a hidden input. The text added so far is hard-coded Vietnamese at each call site (`searchPlaceholder`, `emptyText`) and waits for the i18n phase. jsdom tests need `ResizeObserver` and `scrollIntoView` stubs: `tests/unit/ui/helpers.tsx` defines both.
- **BulkActionBar**: each action is `() => Promise<void>`; the bar handles loading, success toast, error toast with the message. On success it calls `onClear` (the rows were handled), on failure it keeps the selection for a retry. A visually hidden `role="status"` live region stays mounted even with nothing selected, so the count is announced when it appears.
- **ReviewStatusSelect**: `onChange(next|null) => Promise<void>`; rejection reverts the control and toasts the error. `className` replaces the default `w-36` (use `w-full` inside a fixed-width column).
- **AutosaveNote** (`components/features/shared/autosave-note.tsx`): props `value`, `label` (accessible name), `onSave(text) => Promise<void>`, optional `placeholder` and `debounceMs` (default 1000). Saves on blur or after the debounce. A failed save keeps the draft in the field, says so in words (with a toast) and the next blur or keystroke retries. A new server `value` replaces the field only when nothing is unsaved. **Unmount flush:** a virtualised table row that scrolls away inside the debounce unmounts its field; the cleanup then saves the unsaved draft at once (skipped when it equals the saved text or the text a save is already sending), and a failure there is only a toast. Covered by `tests/unit/pages/autosave-note-unmount-flush.test.ts`.
- **JobProgress**: `GET /api/jobs/:id` returns the jobs row in **snake_case with no key mapping** (the `Job` contract in `lib/views/types.ts`), either bare or under `job`; the UI reads `Job.pick({ id, status, progress_current, progress_total, progress_message, error })` plus an optional `result` (`lib/ui/job-snapshot.ts`), so there is one wire shape. `progress_current` is required, `progress_total` / `progress_message` / `error` are required but nullable (null total = indeterminate bar). The response is validated with zod; a missing or camelCase field shows as an error in the component, not as a silently indeterminate bar. Polls every 2 s, stops on `done` / `failed`, aborts on unmount, keeps polling (and says so) after a network error. Fires `onFinish` once (use it for `router.refresh()`). A done job shows its result (`JobResultBlock`: the message, then the report lines in a `<pre>`, see `lib/ui/job-result.ts`; the lines also carry re-opened products with their changes, PDP pages that could not be read, items skipped for an unexpected shape, warnings and lists that could not be read, 20 items per list); with `onDismiss` the finished panel keeps that result until the user presses "Đóng". Starters use `useFollowedJob` (`components/jobs/use-followed-job.tsx`): live progress, then the result until closed. The Sources job history shows the same result in a "Kết quả" column, with the lines folded behind a "Chi tiết (n dòng)" disclosure.
- **Listing payload**: the collection and season pages send the table a compact listing (`lib/ui/listing-wire.ts`, decoded in `WireListingTable`): never pass `ProductView[]` straight to a Client Component from a page. Listing rows carry no image-check detail (`detail_deferred`); "Chi tiết" loads it from `GET /api/products/<handle>`. The 36 px thumbnails are `next/image` with `unoptimized` (the `thumbs` URL is already a 240 px CDN rendition).
- **Excel downloads**: `ExcelDownloadLink` (a real `<a download>`; with JavaScript it fetches the file, shows `aria-busy` and a spinner, saves it under the server's name and ends with a toast).
- **Toast**: `useToast()` needs `<ToastProvider>` (already in `app/layout.tsx`). Toasts never take focus. `success` / `info` auto-dismiss after 5 s; **`error` toasts stay until the user dismisses them** (WCAG 2.2.1). At most 5 are shown: over the cap the oldest non-error toast goes first, so an unread error survives; errors are dropped (oldest first) only when all five are errors, and a new success / info toast arriving when five errors are on screen is the one that is dropped. The region is `z-[60]`, above Drawer / ImageLightbox (`z-50`) and their scrim (`z-40`), and is an `aria-live` region so Radix modals do not `aria-hidden` it. A click on a toast does not dismiss an open Drawer / ImageLightbox: both pass `keepModalOpenForToasts` (exported by `toast.tsx`) as `onInteractOutside`; any new modal built on `DialogPrimitive.Content` must do the same. **Keyboard limit:** while a modal focus trap is active (Drawer, ImageLightbox) toasts cannot be reached with Tab, so an error raised from inside a modal cannot be dismissed from the keyboard until the modal closes; screen readers still hear it through the live region, and the toast is still there after the modal closes. Do not move focus into a toast to work around this.
- **DataFreshness**: `now` is a required prop (pass the request time); a default `new Date()` renders differently on the server and in the browser (hydration mismatch).
- **ImageLightbox**: controlled by `index` (`null` = closed). Uses `next/image`; hosts other than `cdn.shopify.com` will throw in dev (see `next.config.ts`).
- **Rules errors**: schemas are strict, so one typo in a YAML breaks that file's loader. `loadAllRules()` (`lib/rules/load-all-rules.ts`) never throws for a bad file: it returns `{ ok: true, rules }` or `{ ok: false, errors }`; `ruleErrorLines(errors)` gives `<file>: <key path>: <message>` lines. Pages show them with `RuleErrorsPanel` (`components/shell/rule-errors-panel.tsx`) and fill `DataStatus.rules[].error`. `app/error.tsx` is the last-resort boundary (Vietnamese text, English detail, no stack). **Scan and check jobs must refuse to run while any rule file is invalid** (phases 05/06 call `loadAllRules()` first). In production Next replaces the message of an error thrown in a Server Component by a generic one (only `digest` survives), so pages must render the returned errors instead of throwing them. Loaded rule values are deep-frozen and cached by mtime, ctime, size and inode: copy before changing (Python re-parses on every call).
- **Banner**: `app/layout.tsx` passes `await rateLimitBanner()` (components/features/sources/rate-limit-banner.tsx) to `AppShell`'s `banners` slot: a page-wide warning while the last HTTP 429 in `<data dir>/logs/rate_limits.log` is under an hour old. It is a function, not a component, and reads the log per request (`connection()`), so it is never baked into a prerendered page. It returns `null` otherwise, and then `AppShell` renders no banner region at all, so no gap is left; a banner component that renders nothing is also covered (the region carries `empty:hidden`). `Banner` (`components/shell/banner.tsx`) takes `variant` (`info`, `success`, `warning`, `error`), `title`, optional `action` and `onDismiss`; `warning` and `error` use `role="alert"`, the others `role="status"`.
- **Breadcrumbs**: `PageHeader` renders them (the shell no longer does): `crumbs` when given, else `PathBreadcrumbs`. Without `crumbs` the trail comes from the URL (`breadcrumbsForPath`) and its last crumb is the raw handle; a detail page passes `crumbs={detailCrumbs({ label, href }, name)}` (`lib/ui/nav-items.ts`) to show the item name. `/products` redirects to `/collections` (the "Sản phẩm" crumb links there).
- **Server/client boundary**: only plain values cross it. A Server Component page cannot pass a function or a component (a lucide icon, a render prop, a callback) to a Client Component: Next.js throws while rendering ("Functions cannot be passed directly to Client Components"), which jsdom tests cannot see because they render everything on the client. `JobLauncher` therefore takes an icon *name* (`icon="refresh"`), and `tests/unit/pages/server-client-boundary.test.ts` guards that prop. Check a new Client Component's props the same way, in a real browser.
- **Page data**: pages call a loader in `components/features/<page>/load-*.ts` that returns `Loaded<T>` (`ok`, `not_found` or `error`, never throws); `LoadProblem` shows the error in words and turns `not_found` into the framework 404. The loaders call the phase 06 read models (`lib/views/*`) and the phase 05 season helpers directly (no internal HTTP); mutations and job calls go through `components/features/shared/api-client.ts`, which names those endpoints. Two reads name one themselves: the pages build the `/api/export` href for `ExcelDownloadLink`, and `listing/deferred-check-details.tsx` reads `GET /api/products/<handle>` with `apiGet`.

## Pre-delivery checklist (`references/pro-rules.md` + web part of `quick-reference.md` §1-3)

The skill's checklist targets native apps; items that do not apply to web are marked N/A. "Test" = automated in `tests/unit/ui`; "Browser" = checked by hand in Chromium via Playwright MCP against `next dev`.

### Process
- [x] Only relevant searches were run (table). nextjs stack query had no match, said so above.
- [x] quick-reference §1-§3 reviewed as the final pass (rows below).
- [x] 375 px: no horizontal page scroll, menu collapses (Browser). Landscape phone: not tested.
- [~] Reduced motion: global `prefers-reduced-motion` rule (animation and transition 0.01 ms) asserted on the compiled CSS (Test); not exercised with the OS setting in a browser. Dynamic Type: N/A on web; `rem` units used, not stress-tested at 200% text.
- [x] Dark contrast checked separately from light (Test: 3 themes) and screenshot checked (Browser).
- [~] Touch targets (**changed 2026-12-01, UI redesign phase 01, user decision**): below 768 px default Button, inputs, nav items, sort headers, checkboxes (44 px hit area), lightbox buttons are >= 44 px; from 768 px the evon sizes apply: default Button, Input, Select and the dialog close button are 40 px, `Button size="sm"` is 32 px (bulk bar). Other exceptions: toast dismiss 36 px, breadcrumb links 24 px. The Banner dismiss button is 44 px (not an exception). All meet WCAG 2.2 target size (24 px); chosen for density 8.

### Visual quality
- [x] No emoji as icons; all icons are Lucide SVG, `aria-hidden` when beside text. Table headers use Lucide arrows, not emoji.
- [x] One icon family and style (Lucide, 1.5-2 px stroke via the library default).
- [x] No brand logo is drawn (the header is text). Nothing invented.
- [x] Press/hover states change colour only, no layout shift.
- [x] Semantic tokens only; grep test enforces it.

### Interaction
- [x] Pressed/hover feedback on buttons, nav, rows (colour transitions 120 ms).
- [~] Disabled states: `disabled` attribute + 50 % opacity (Test for Button loading/disabled via BulkActionBar, ReviewStatusSelect).
- [x] Async actions show loading (spinner + `aria-busy`), then success or error toast (Test: BulkActionBar, ReviewStatusSelect, JobProgress).
- [x] Screen reader order = visual order (DOM order); icon-only controls have accessible names (Test via axe).
- [x] No gesture-only interaction; everything works from the keyboard (Test: sort, select with Space, lightbox arrows/Esc/Home/End, Drawer Esc, toast dismiss).
- N/A native gesture conflicts.

### Light / dark
- [x] Text >= 4.5:1, non-text >= 3:1, both themes (Test).
- [x] Borders/dividers visible in dark (`--color-border` 2E2E2E on 141414 is decorative only; control borders use `--color-border-input` 3:1, Test).
- [x] Scrim: ink at 60-80 % over either theme keeps the foreground card legible (Browser not captured for the open dialog; Test only checks it opens).
- [x] Both themes exercised (Test + Browser).

### Layout
- N/A Safe areas.
- [x] Sticky header and sticky first columns have opaque backgrounds; the sticky bulk bar sits at `bottom-4`; the skip link and `focus-visible` outline are not hidden by sticky UI (Browser on the table).
- [x] 8 px rhythm via Tailwind spacing (4 px base: 8/12/16/24).
- [x] Prose capped with `max-w-prose`; page content capped at `max-w-7xl`.
- [x] Tables live in a scroll wrapper (`overflow-auto`, focusable, labelled), no body horizontal scroll.

### Accessibility
- [x] Decorative icons `aria-hidden`; meaningful ones have text beside them.
- [x] Form controls have visible labels (FilterBar) or an `sr-only` label plus explicit name (ReviewStatusSelect, checkboxes).
- [x] Colour is never the only indicator (status = icon + text; active nav = `aria-current` + bold + left bar; stale data = text).
- [x] Skip link first in tab order, lands on a focusable `<main>` (Test).
- [x] One `<h1>` per page, headings sequential (Test on the shell).
- [x] `aria-sort` on sortable headers, `aria-rowcount` / `aria-rowindex` on the virtual table (Test).
- [x] Toasts: `aria-live="polite"`, no focus steal (Test).
- [x] Focus visible everywhere: global 2 px `--color-focus-ring` outline.
- [x] Modals trap focus, close on Esc and the close button, return focus to the opener (Test: Drawer, ImageLightbox).
- [x] axe (serious + critical) = 0 on StatusBadge (6 statuses), BulkActionBar, DataTable, FilterBar, ImageLightbox, JobProgress, Drawer, ReviewStatusSelect, EmptyState, AppShell, DataFreshness. A control test proves the harness does detect violations.
- N/A authentication, auto-rotating content, drag/swipe.

**axe limits:** jsdom has no layout, so axe's `color-contrast` rule is switched off in tests; contrast is covered by the token tests above. Real-browser axe has not been run.

## Performance evidence

- Test (jsdom, viewport mocked to 440 px): 10,000 rows render a window of < 200 DOM rows and the window moves on scroll; select-all returns 10,000 ids. Also with mixed measured heights (48 / 160 px, `getBoundingClientRect` mocked per `data-index`): still < 200 rows, taller rows give a smaller window and a taller scroll height. A 0 px measurement (jsdom, hidden) falls back to the estimate.
- Browser (Chromium via Playwright MCP, `next dev`, throwaway 10,000-row page with 25-line notes on every 3rd row, removed afterwards): rows measured at 149 px and 53 px, 15-24 `tr` in the DOM at the top, middle and end, scroll to row 9999 works, no cell clipped (`scrollHeight <= clientHeight`). Frame-time and image-load height shifts were not profiled.
- Browser (dev server, throwaway 10,000-row page, removed afterwards): 20-28 `tr` in the DOM, `aria-rowcount` 10001, sticky header, 41 scroll jumps of 250 rows each averaged 14 ms per frame (rAF-bound). Production build not profiled.

## Decisions and caveats for later phases

- **Route key**: detail pages are keyed by **handle**: `/collections/[handle]`, `/products/[handle]` (phase 06 read models and the `Product*` views are keyed by handle; phase 08 text that says `[sku]` is superseded). SKU is shown and searchable but is not the URL key (every product has a handle; a SKU can be missing, e.g. a product that is not in Odoo).
- **Pages**: the Dashboard is `app/(pages)/page.tsx` (the placeholder `app/page.tsx` is gone). `/season` is an index that shows the Dashboard's season panel full-page; `/season/[slug]` is the occasion.
- **next/font** (`app/layout.tsx`) downloads Montserrat, Fira Sans and Fira Code from Google at **build time** (`next build` / first `next dev`); the build needs network. Offline or firewalled builds fail until the fonts are vendored with `next/font/local`. Runtime does not need network.
- **Regex IGNORECASE**: Python `re.IGNORECASE` on str patterns treats `İ` (U+0130) and `ı` (U+0131) as case variants of `i` / `I` (`re.match("i", "İ", re.I)` is a match); JavaScript `/iu` and `/iv` do not (they use CaseFolding C/S only). `lib/py-compat/unicode-regex.ts` does not emulate this: no rule or fixture title contains them today. If one does, expand `i` / `I` to `[iIİı]` in the translation and add a parity case.
- **Unicode version drift**: the Python tool runs Unicode 15.0.0 (CPython 3.12.9; `unicode_data_version` in `pycompat-cases.json`), Node 24 / ICU use Unicode 17. Property checks (`isalpha`, `isupper`, `\w`, casefold) agree on every code point that existed in 15.0 (0 diffs over 286,719 characters in review); characters added in 16 and 17 differ (e.g. U+0295 `islower`). Irrelevant for lovepop.com data today; re-run the battery (`scripts/python/`) when the Python tool changes version.
- **YAML numbers**: the loader cannot tell `13` from `13.0` (Python keeps int vs float); the shipped files only contain integers. See the header of `lib/rules/load-rule-file.ts`.

## Known gaps

- No theme toggle.
