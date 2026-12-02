# Review: UI phase 03 (shared heavy components restyle), uncommitted diff vs HEAD

Scope: 25 modified + 4 untracked (data-table-props.ts, filter-bar-demo, job-and-media-demo, table-and-bulk-demo). Depth: full diff + callers. All files < 200 lines (max data-table.tsx 185). No raw hex/rgb in changed files.
Not re-run: typecheck/lint/test/build/E2E (main session). Run by me: Tailwind v4 compile of every class string in the changed files (1004 candidates, all emit CSS, none silently dropped), real-Chrome check of `<summary>` marker.

## Verdict: APPROVE WITH WARNINGS. No critical. 2 warnings are real behaviour/a11y regressions, cheap to fix.

## Critical
None.

## Warning

W1. `components/jobs/job-result-block.tsx:18` — `<summary className="inline-flex ... items-center">` removes the disclosure triangle.
Only `display:list-item` shows the marker. Verified in Chrome (screenshot: default summary has the triangle, `inline-flex` summary shows bare text). globals.css has no `summary::marker` rule. Result: "Chi tiết (N dòng)" in the job history table has no open/closed affordance; only hover underline hints it is interactive. Hits touch users hardest (no hover).
Fix: keep list-item display: `className="min-h-11 cursor-pointer py-2.5 text-xs font-medium text-foreground hover:underline md:min-h-8 md:py-1.5"` (no flex), or flex + explicit `ChevronRight aria-hidden` that rotates with `group-open` (then add `group` to `<details>`; `group-open:` is valid in v4).

W2. `components/media/image-lightbox.tsx:70-72` — skeleton is stuck forever when the image fails.
`Skeleton` shows until `onLoad`. No `onError`, so a 404 / blocked CDN / network drop leaves a pulsing placeholder behind a broken-image icon, indistinguishable from "still loading" (before: static muted box). Not stuck for cached images or pre-hydration: next/image replays `img.complete` -> `handleLoading` -> `onLoad` in its layout effect (checked node_modules/next/dist/client/image-component.js:163, and the Image only mounts after the dialog opens anyway), and the `key={current.src}` + `loadedSrc !== current.src` comparison is correct when navigating A->B->A. Quirk: a broken image that is already `complete` at mount also fires onLoad (decode error is swallowed), so only in-flight failures hit this.
Fix, no new copy needed: `onError={() => setLoadedSrc(current.src)}` (settles the skeleton, restores old appearance). Better, separate `failedSrc` and show a muted line, but that is new copy; only if the owner approves.

## Suggestion

S1. `components/data-table/data-table.tsx:112-132,140` — empty table behaviour change (intended, but undocumented): early `return` replaced by header + `EmptyBodyRow`. Contract checks all hold (aria-rowcount = rows+1, aria-rowindex on header/body rows, aria-sort, relative scroll container, pruning unchanged, select-all hidden only when 0 rows). Side effects:
- empty select-column `<th>` has no text -> axe `empty-table-header` (minor, best-practice; your axe gate is serious+critical so it passes). Add `<span className="sr-only">` with an existing label, or `aria-hidden` the cell.
- `EmptyBodyRow` `<tr>` (selection-column.tsx:57) has no `aria-rowindex` while the table sets `aria-rowcount`; add `aria-rowindex={2}`.
- the scroll region is `tabIndex=0` even with nothing to scroll: one extra tab stop on an empty table. Could drop tabIndex when `isEmpty`.
- docs/design-system.md DataTable paragraph (line 57) does not mention the new empty rendering; update when docs are next touched.

S2. `components/data-table/selection-column.tsx:44-47` — `bg-inherit` on pinned cells is correct today, latent trap tomorrow. Checked: sticky header `bg-surface` opaque, z-3 over pinned z-1; tr bg (`surface`, `item-hover`, `secondary`, `secondary-hover`) are all opaque tokens so pinned cells never show scrolled content; variant order (`data-[selected]:hover:` stacked) resolves hover vs selected correctly; twMerge swaps `bg-surface` for a `getRowClassName` bg. Trap: `getRowClassName` returning a translucent tint (the only caller, listing-table.tsx:33, uses `bg-muted/50`) on a row that renders pinned data cells would let content bleed through. Today it only tints `renderFullRow` rows, whose cells are not pinned, so no bug. Add one line to the `getRowClassName` JSDoc in data-table-props.ts: "tint must be opaque on rows with pinned cells".

S3. `components/features/shared/confirm-dialog.tsx` + `dialog-classes.ts:15` — focus: Hủy still gets initial focus (Radix default = first tabbable in DOM; Hủy is first in DOM and enabled at open; `useRestoreFocus.onOpenAutoFocus` does not preventDefault). By reading only, not executed, and no test asserts it (`overlays-and-feedback.test.ts` only checks focus restore). Add a 5-line assertion `expect(document.activeElement).toBe(getByRole('button',{name:'Hủy'}))`. Under `sm` the footer is `flex-col-reverse`: visual order is Xác nhận above Hủy but tab order is Hủy then Xác nhận (focus goes bottom to top). Common pattern, 2.4.3 grey area; fine to keep, just know it.
Reduced motion: OK. `dialog-in` animates the `scale` property while centring uses `translate`, no conflict; the global `prefers-reduced-motion` block in globals.css (animation-duration 0.01ms !important) covers `dialog-in`; same animation name on close means Radix Presence does not delay unmount.

S4. `components/features/sources/job-status-badge.tsx:7` (outside the diff, same app) still maps `running` to `status-noref` (amber), while JobProgress now maps running to neutral (M7: amber = a person must act). Same job shows two colours depending on the page. Fix when the sources page is rebuilt (phase 08/09) or now, one token swap.

S5. `components/features/shared/load-problem.tsx:13` — `role="alert"` is acceptable: one per page, server-rendered, so no live-region storm (checked 12 callers; at most `RuleProblemNotice` beside it, `Banner` warning/error is also role=alert, so worst case two assertive announcements on a failed load). Heading `h2` is still found by the page test (pages-render-read-model.test.ts:68). Note SSR-initial alerts are announced inconsistently by screen readers; the visible h2+message is the real signal. No change needed.

S6. `components/media/image-lightbox.tsx:68` — loading state is hidden from AT (Skeleton is `aria-hidden`; its own docstring says the loading region should carry `aria-busy`). Add `aria-busy={!!current && loadedSrc !== current.src}` on the image wrapper div.

S7. `components/features/shared/autosave-note.tsx:93-96` — fragment around plain text `<>Đang lưu…</>` is redundant now the spinner is gone. Cosmetic. Behaviour contract intact (debounce, save-on-blur, role=status, error text, toast).

S8. `components/features/design-system/table-and-bulk-demo.tsx:25` and `list-row-table-demo.tsx:48` — two regions with identical `label="Bảng mẫu kết quả kiểm tra"` on one page (axe `landmark-unique`, moderate; temporary page). Rename one.

S9. `components/jobs/job-result-block.tsx:14` — `<pre>` keeps `max-h-80 overflow-y-auto` with no tab stop: keyboard users cannot scroll a long report (axe `scrollable-region-focusable`, serious when it overflows). Pre-existing with `overflow-auto`, not introduced here; `tabIndex={0}` + `role="region"` + aria-label would close it. The switch to `whitespace-pre-wrap` is a deliberate R10 behaviour change (wrapped lines break column alignment of the check-access report on narrow widths); acknowledged in the comment.

## Verified OK (asked in brief)
- `not-disabled:not-aria-busy:hover:*` compiles to `.cls:not(:disabled):not([aria-busy="true"]):hover` inside `@media (hover:hover)`. `<a>` never matches `:disabled`, so links keep hover; ExcelDownloadLink sets `aria-busy="true"` while pending (guarded against re-entry at line 28). Button sets aria-busy only when `loading`.
- No `group-data-[...]` anywhere in the changed files.
- Token utilities: every class in the 29 files emits CSS (bg-surface, bg-item-hover, bg-secondary(-hover), bg-button-hover, shadow-card/popover/modal, text-heading, ring-foreground/5, bg-scrim/60, rounded-card, animate-[dialog-in_...] with keyframe present, text-status-*, bg-status-*-bg). Legacy `text-foreground-body`, `bg-primary-tint` still defined in the legacy @theme block.
- FilterBar: Checkbox forwards `id`; input has aria-label plus the external `<label htmlFor>` (and Checkbox's own wrapping label); names agree, click on text toggles once, Space native, `setFilters` / `TOGGLE_ON` / URL path untouched. Minor: Checkbox label box is fixed `size-11` inside an `md:h-10` row, 2px overhang, cosmetic.
- DataTable contracts: measureElement + getItemKey by id + rowHeight minimum, no overflow-hidden/clamp in cells, `relative` container, aria-rowcount/rowindex/sort, selection pruning and select-all untouched, renderFullRow / getRowClassName / columnWidths intact (columnWidths ignored only when empty).
- DataTableProps move: data-table.tsx re-exports `DataTableProps`; all 8 importers use `data-table` (none import props directly); type-only re-export, no runtime change.
- Server/client boundary: all four demo files are `'use client'`; page.tsx (server) imports only components from them; `list-row-table-demo.tsx` now exports non-component constants but its only importer is another client module. `LoadProblem` stays a server component (calls `notFound`) and is rendered from a server demo. `dialog-classes.ts` stays plain.
- StatusBadge: icon + Vietnamese label kept, unknown value neutral (SKIPPED tone) with `data-status="UNKNOWN"`, wraps via `[overflow-wrap:anywhere]`; twMerge resolves nowrap vs normal. `[&_svg]:size-*` sizing beats lucide width/height attrs.
- review-meta.ts: tone only (FIXED neutral). button.tsx: only the approved hover change.
- StatTile: `tone` prop now colours the icon tile instead of the whole card; all 7 callers pass `bg-*-bg text-*` pairs, so they still work; status still carried by label + icon.

## Done well
Behaviour contracts held through a visual rebuild; sticky/hover/selected logic centralised in `ROW_CLASSES`/`stickyCellClass`; demo page uses real components with fixed data and module-level stable `getRowId`; honest comments citing the rule each change follows; `not-disabled:` rather than `enabled:` with the reason written down.

## Actions in order
1. W1 summary marker (one class edit).
2. W2 `onError` on lightbox Image.
3. S3 add the Hủy-initial-focus test (guards the stated focus requirement).
4. S1 `aria-rowindex`/empty `th` name, S6 aria-busy, S2 JSDoc line, S8 rename, S4 token swap.
5. Docs: DataTable empty rendering line in docs/design-system.md.

## Numbers
Type coverage / test coverage: not measured by me (main: typecheck 0, lint 0, 4293 pass/15 skip, E2E 13/13 incl. axe). Class validity: 1004 candidates, 0 dropped. Findings: 0 critical, 2 warning, 9 suggestion.

## Still unresolved
- Phase file lines 29: owner-approved extra items (1) `components/features/shared/rule-status.tsx` copy ("Sửa file YAML trước", banner title) and (2) `app/error.tsx:7` `RULE_ERROR` regex + `app-error.test.ts` case are NOT in this diff (rule-status.tsx:20,27 and error.tsx:7 unchanged at HEAD). Deferred on purpose (brief says app copy unchanged) or still to do? Todo boxes for phase 03 are all unchecked, including W1/S1/S2 from reviewer 261201-1743 which this diff does implement.
- Not measured here: 10,000-row scroll evidence (phase step 3) and the `--sweep --stress` probe; only the main session can confirm.
- Hủy initial focus verified by code reading only.
