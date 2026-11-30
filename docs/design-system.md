# Design system (phase 07)

UI shell and shared components for PDP Audit. Direction: **Minimalism & Swiss**, density 8 (dense dashboard, 8-32 px spacing), variance 3, motion 2.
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

Review values (`OK`, `NEEDS_FIX`, `FIXED`, none) live in `lib/ui/review-meta.ts`. `rule_wrong` is a separate flag added by phase 06 and is not modelled here.

## Components

| Area | Files | Notes |
|---|---|---|
| Primitives | `components/ui/{button,input,select,checkbox,skeleton,dialog,drawer,toast,empty-state}.tsx` | Hand-written in shadcn style (new-york, Radix Dialog) on tokens. `components.json` is set so `shadcn add` later lands in the same place and uses `@/lib/ui/cn`. Native `<select>` and `<input type=checkbox>` on purpose (free keyboard + screen reader support). |
| Shell | `components/shell/{app-shell,nav-sidebar,breadcrumbs,banner,page-header}.tsx` | Skip link, 9 nav items, breadcrumbs from the URL, `banners` slot, one `<main id="main-content">`. Sidebar from `lg`, collapsible menu below. |
| Status | `components/status/{status-badge,review-badge,review-status-select,data-freshness}.tsx` | |
| Data table | `components/data-table/{data-table,selection-column,sort-header,bulk-action-bar,filter-bar,data-table-features}.tsx` | TanStack Table v9 (sorting + selection features) + `@tanstack/react-virtual`. |
| Media / jobs | `components/media/image-lightbox.tsx`, `components/jobs/job-progress.tsx` | |
| Logic | `lib/ui/{cn,status-meta,review-meta,nav-items,url-filters,use-url-filters,job-snapshot,relative-time}.ts` | |

### Contracts for phase 08/09

- **DataTable**: `columns` come from `createDataTableColumnHelper<Row>()`. Pass `getRowId` (stable id), `label` (accessible name), `enableSelection`. Selection is controlled with `rowSelection` + `onRowSelectionChange(state)` or kept internally. Row height is fixed (`rowHeight`, default 48); text is clamped to 2 lines, so put the full text in a `Drawer`. Use `columnWidths` for fixed layout so columns do not jump while scrolling. Select-all selects every row, not only the rendered window. Sorting is client-side on the rows you pass in; filtering lives in the URL (below), so the page must filter `data` itself from `searchParams`.
- **FilterBar**: `fields: FilterField[]` (`search` or `select`). Values are written with `router.replace` (no history spam), `page` is reset on every change, foreign query keys survive, invalid select values in the URL are ignored. Pass a module-level constant for `fields` (the hook memoises on it).
- **BulkActionBar**: each action is `() => Promise<void>`; the bar handles loading, success toast, error toast with the message. It does not clear the selection: do that in the action (success) or `onClear`.
- **ReviewStatusSelect**: `onChange(next|null) => Promise<void>`; rejection reverts the control and toasts the error.
- **JobProgress**: `GET /api/jobs/:id` must return the jobs-table fields `status`, `progressCurrent`, `progressTotal`, `progressMessage`, `error` (either bare or under `job`). The response is validated with zod; a mismatch shows as an error in the component, not as wrong progress. Polls every 2 s, stops on `done` / `failed`, aborts on unmount, keeps polling (and says so) after a network error. Fires `onFinish` once (use it for `router.refresh()`).
- **Toast**: `useToast()` needs `<ToastProvider>` (already in `app/layout.tsx`). Toasts never take focus, auto-dismiss after 5 s.
- **ImageLightbox**: controlled by `index` (`null` = closed). Uses `next/image`; hosts other than `cdn.shopify.com` will throw in dev (see `next.config.ts`).
- **Banner**: pass banners to `AppShell` from the layout when phase 08 has live data (e.g. the 429 block).

## Pre-delivery checklist (`references/pro-rules.md` + web part of `quick-reference.md` §1-3)

The skill's checklist targets native apps; items that do not apply to web are marked N/A. "Test" = automated in `tests/unit/ui`; "Browser" = checked by hand in Chromium via Playwright MCP against `next dev`.

### Process
- [x] Only relevant searches were run (table). nextjs stack query had no match, said so above.
- [x] quick-reference §1-§3 reviewed as the final pass (rows below).
- [x] 375 px: no horizontal page scroll, menu collapses (Browser). Landscape phone: not tested.
- [~] Reduced motion: global `prefers-reduced-motion` rule (animation and transition 0.01 ms) asserted on the compiled CSS (Test); not exercised with the OS setting in a browser. Dynamic Type: N/A on web; `rem` units used, not stress-tested at 200% text.
- [x] Dark contrast checked separately from light (Test: 3 themes) and screenshot checked (Browser).
- [~] Touch targets: default Button, inputs, nav items, sort headers, checkboxes (44 px hit area), lightbox buttons are >= 44 px. **Exceptions:** `Button size="sm"` is 36 px (used in the bulk bar), toast dismiss 36 px, breadcrumb links 24 px. All meet WCAG 2.2 target size (24 px); chosen for density 8.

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

- Test (jsdom, viewport mocked to 440 px): 10,000 rows render a window of < 200 DOM rows and the window moves on scroll; select-all returns 10,000 ids.
- Browser (dev server, throwaway 10,000-row page, removed afterwards): 20-28 `tr` in the DOM, `aria-rowcount` 10001, sticky header, 41 scroll jumps of 250 rows each averaged 14 ms per frame (rAF-bound). Production build not profiled.

## Known gaps

- Pages `/collections`, `/season`, `/mismatches`, `/sources`, `/image-check`, `/rules`, `/reports`, `/settings` and the detail routes do not exist yet (phases 08/09); the nav links 404 until then. `/season` has no index in the plan (only `/season/[slug]`): phase 08 should add an index or redirect.
- Breadcrumb labels for detail routes are the URL segment (handle/SKU). A page that wants a product name needs a `crumbs` override (not built, YAGNI until phase 08 asks).
- No theme toggle.
