## Review Summary: UI redesign phases 00 + 01 (pdp-audit-web, uncommitted)

### Scope
- Files: DESIGN.md; ../design-system/pdp-audit/{tokens.css,color-tokens.md}; styles/tokens.css; app/globals.css; app/layout.tsx; components/ui/{button,checkbox,dialog,empty-state,input,select,skeleton}.tsx + dialog-classes.ts; components/media/image-lightbox.tsx; app/(pages)/design-system/**; components/features/design-system/**; app/icon.png (icon.svg removed); public/brand/lovepop-mark.png; tests/unit/ui/{compiled-css,no-raw-hex,status-contrast}.test.ts + token-parser.ts; tests/unit/packaging-extra/favicon-lovepop-mark.test.ts
- Diff: 17 tracked files, +679/-304, plus ~25 new files. Depth: full on the listed paths. Plan read: plan.md, phase-00, phase-01 (acceptance criteria).
- Run by me: `tsc --noEmit` exit 0; `eslint` on touched dirs 0 findings; `vitest run tests/unit/ui tests/unit/packaging-extra tests/unit/pages` 53 files / 387 pass / 2 skipped; compiled globals.css with @tailwindcss/postcss and checked the utilities used by the primitives exist. NOT run: full `npm test`, `next build`, E2E/axe, browser probe.
- Side effect to disclose: I briefly created `pdp-audit-web/.rv-compile.mjs` to compile the CSS and deleted it right after. Tree is clean of it.

### Assessment
Solid, mostly faithful port. Primitive props/variants and a11y hooks are preserved; contrast thresholds untouched; no business-logic, API, DB or worker file changed; server/client boundary on the new page is correct; page is not in nav and still passes through `proxy.ts`. No critical findings. Main issues are documentation/comment claims that are false, one silently-moved size contract, and a global scrollbar change nobody asked for.

### Critical
None.

### High (warning)
**W1. `dialog-classes.ts` is consumed only by the preview, and its comments claim otherwise.**
- `components/ui/dialog-classes.ts:1-2` says "dialog.tsx re-exports them"; `dialog.tsx` does not (line 8 just points at the file). Line 6-9 says every modal "(ConfirmDialog, the /design-system preview) draws the same box"; `components/features/shared/confirm-dialog.tsx:44` still uses its own `border-border-strong bg-card shadow-lg gap-4 font-heading` classes. `modal-preview.tsx:7` says "SAME classes the real dialog uses". Net: the gate approved a modal frame that no real modal renders; phase 01's "modal" primitive is only half done (overlay + close button restyled).
- Cost: reviewer/user trust in the /design-system page, and phase 02/03 may assume the modal is done.
- Fix (pick one): (a) in `confirm-dialog.tsx` use `className={cn(dialogPanelClasses, dialogPositionClasses)}`, `dialogTitleClasses`, `dialogDescriptionClasses`, `dialogFooterClasses` (that file is phase 03's, so a one-line ownership note in the commit); or (b) keep scope, delete the two false sentences and add "ConfirmDialog/Drawer/ImageLightbox adopt these in phase 02/03" to the phase 02 todo.

**W2. Hit-area contract moved without a record.**
- Desktop (md+) sizes shrank: Button default 44 to 40, `sm` 36 to 32, icon 44 to 40 (`button.tsx:30-34`), Input/Select 44 to 40 (`input.tsx:9`), DialogCloseButton 44 to 40 (`dialog.tsx:34`). `docs/design-system.md:84` still says default Button, inputs and checkboxes are 44 px and `sm` is 36 px; phase-01 Requirements say keep "vùng bấm". No test pins any size, so it moved silently.
- Still passes WCAG 2.2 AA 2.5.8 (24 px); touch (<md) stays 44. Checkbox keeps its 44 px label.
- Fix: either keep 44 (`md:min-h-11`), or record the decision: add a line to DESIGN.md "Người dùng dặn" and edit `docs/design-system.md:84` now (not phase 11) so the contract text matches.

**W3. `color-tokens.md` is stale vs the Mint sương tokens (phase-01 todo is ticked).** `../design-system/pdp-audit/color-tokens.md`:
- Table says background `#f4f4f6`, foreground `#2c2c2c`, muted `#707070`, border `#f7f7f8`/`#eaeaea`, "Nổi P7 + ring-1 ring-black/3, hover shadow-md". Actual (`styles/tokens.css`): `#f1faf6`, `#10231a`, `#52645b`, `#dcefe5`/`#c9eedb`, no ring, `shadow-card-hover`.
- "Pairs checked" ratios (12.71, 13.97, 4.95, 4.51) are the old values.
- "Known failing pair: muted-foreground on --secondary 4.04" contradicts the test, which now asserts muted-foreground on `--secondary` >= 4.5 and passes (mint: ~5.6).
- `tokens.css` header/body comments also still talk about dark mode ("CHO CẢ SÁNG LẪN TỐI", "Nền tối tự đảo", `#f4f4f6` examples at `--tab-rail`/`--tab-selected`).
- Fix: regenerate the table from tokens.css; edit the SOURCE tokens.css comments then `cp` to styles/ (keep `cmp` identical, currently SAME).

**W4. Global scrollbar restyle shipped in tokens.css (not in plan, not in DESIGN.md).** `styles/tokens.css` (the "THANH CUỘN TỰ ẨN" block): `::-webkit-scrollbar` 4 px, thumb transparent until hover.
- Affects every page, including the 10k-row virtualised DataTable and horizontal-scroll tables. Mouse users on classic scrollbars (Windows is likely for Vi) get no visible position cue at rest and a 4 px drag target.
- `.is-scrolling` is driven by a `ScrollbarAutohide` component that does not exist (grep: none), so the "while scrolling" state is dead.
- Fix: drop the block from source tokens.css (keep `.scrollbar-clean`), or decide explicitly, write it in DESIGN.md, and make the rest-state thumb visible (`color-mix(foreground 20%)`, width 8 px).

**W5. Legacy compatibility block is safe but has no removal tracker.** `app/globals.css:62-76` (+ the `.bg-card *` rule at :79).
- Safe: every value points at skill tokens, no self-reference (W2), `compiled-css` W1/W3 test passes, comment says "Phase 11 removes this block". I checked all old `--color-*`/`--radius-*`/`--font-*` names: only `focus-ring, foreground-inverse, on-primary, surface-inverse, surface-muted, font-mono` vanished and none are used in app/components/lib (`font-mono` falls to Tailwind default and is emitted, 4 refs in compiled output).
- Gap: `grep -i legacy|primary-tint|rounded-button|font-heading` over phase-02..11 files returns nothing. Phase 11 does not list removing the block, the `.bg-card *` rule, or `compiled-css.test.ts` expectations `.rounded-button`/`.font-heading`. They will linger.
- Fix: add a phase-11 todo: remove `foreground-muted, foreground-body, border-input, primary-tint, on-primary-tint, link, scrim, font-heading, radius-button, radius-control` + `.bg-card *`, then update the two test lists. Optional: a test that fails when a legacy name has zero usages, to force the cleanup.
- Semantic trap checked: `--color-secondary` now means the mint selection fill (was the dark brand colour). No `text-secondary/border-secondary` remain except the one you already fixed in image-lightbox. Good catch, but note that edit is outside phase-01 file ownership (phase 03 owns `components/media/**`); fine, mention in the commit.

**W6. Latent AA miss: `--error-text` (#e7000b) on `--background` (#f1faf6) = 4.48:1.** Only checked on `--surface` (4.77) in `status-contrast.test.ts`. No use outside /design-system today, but phase 09 forms put helper errors on the mint page. Fix: use `--error-strong` (#c10007, 6.04 on mint) for field error text, or add the pair `['--error-text','--background']` to the test and darken the token one step.

### Medium (suggestion)
- **S1 Button hover on disabled/busy.** `disabled:pointer-events-none` was removed (`button.tsx:14-17`), so `hover:brightness-90` / `hover:bg-button-hover` still fire on disabled and loading buttons. Fix: `enabled:hover:brightness-90`, `enabled:hover:bg-button-hover`, etc.
- **S2 `[overflow-wrap:anywhere]` + no `whitespace-nowrap` on Button.** `anywhere` lowers min-content, so a button in an auto-layout table cell/grid track can collapse toward one-letter width (flex rows are safe via `shrink-0`). Check BulkActionBar/toolbar rows in the phase 03 probe; if it bites use `break-words`.
- **S3 Input focus cue is border-colour only.** `outline-hidden` + 1 px border from #8a8a91 to #10231a + a 10% ring. Passes 2.4.7 and the 3:1 test, but it is the sole cue. Optional: `focus:ring-1 focus:ring-foreground`.
- **S4 Test hygiene.** `status-contrast.test.ts` "light only" catches every read error and returns (`catch { return; }`); narrow to ENOENT. `no-raw-hex.test.ts:46` whitelists `--radius-2xl`, referenced nowhere; drop it.
- **S5 `/design-system` guard.** Temporary page has no automated reminder. Suggest a one-line phase-11 todo item "delete page + read-design-tokens.ts"; the page reads `styles/tokens.css` via `process.cwd()` per request (fine, no standalone output in next.config).
- **S6 Plan bookkeeping.** phase-00 todo boxes (plugin, `npm test`+tag, dev data, audit+baseline, DESIGN.md) are still unticked though tag `ui-before-evon` and `visuals/baseline` (12 route dirs) exist; plan.md statuses are `pending`. Phase-01 success criterion `git diff --name-only ui-before-evon..HEAD -- lib/rules ...` now lists the OTHER plan's commits; scope it to this plan's commits/working tree (the working-tree diff has zero files under lib/, worker/, app/api/, scripts/).
- **S7 Perf nits.** `.bg-surface *`/`.bg-card *` descendant selectors that set a custom property add style-recalc work in deep trees; `background-attachment: fixed` on body repaints during scroll (iOS ignores it). Not blocking at app scale.

### Low
- `tokens.css` 340 lines / `globals.css` 179 lines: CSS, source-copied from the skill; the <200 rule is for code. All TSX/TS files are < 200 lines (max 110) and kebab-case.
- `globals.css:64` comment says nav selected is "near-black", but `nav-sidebar.tsx:45` and mismatches tabs still use `border-primary` (green border). Cosmetic until phase 02.
- `DESIGN.md` says token `--color-primary`; the token is `--primary` (`--color-primary` is the Tailwind alias).

### Edge Cases Turned Up
- Checkbox indeterminate + checked at once: compiled order puts `peer-indeterminate:opacity-0` after `peer-checked:opacity-100`, so Minus shows, Check hides. Correct.
- `twMerge` outputs verified: `transition-colors` dropped for `transition-[filter]` on the default button; `className="w-36"` correctly replaces `w-full` on Select.
- `not-aria-busy:`, `outline-hidden`, `bg-linear-to-br`, `text-sm/6`, `ring-error-ring`, `border-focus` all compile.
- Headings now default to `--heading` green in base layer; every `<h1-4>` in app/components carries an explicit text-* class, so none inherits wrongly inside a status banner.
- Removed `Inbox` default icon in EmptyState: callers that relied on it lose the icon; heading still `h2`.

### Done Well
- Contract kept: Button `variant`/`size`/`asChild`/`loading` (disabled + `aria-busy`), Checkbox props + `indeterminate` + 44 px label + real `<input>`, native Select, Dialog exports identical (`Dialog…`, `DialogOverlay`, `DialogCloseButton` aria-label "Đóng", `DialogPrimitive`, `useRestoreFocus`), z-index ladder 40/50/60 and `keepModalOpenForToasts` untouched, `focus-visible` ring kept (`--ring` = foreground).
- `dialog-classes.ts` correctly a plain module: constants from a 'use client' file would arrive as client references on a Server page. Page passes no functions to client components (`StatTile`/`Panel` are server components; `ListRowTableDemo` is the only client component and takes no props).
- Tests not weakened: 4.5 text / 3 non-text thresholds unchanged; dark themes removed (scope reduction, stated in the test); pair list grew (heading, mint fills, accent-to end of gradient); FAIL/PASS-vs-accent distinctness kept; new W1/W3 compiled-CSS test and "no dark block" test added; no-raw-hex scanning set and `rgb()/hsl()/oklch()` detector unchanged, and I found no `text-white`/`bg-rose-*`-style palette classes in app/components.
- Light-only done cleanly: `color-scheme: light`, no `dark:`/`data-theme` remnants anywhere in app/components/lib/styles.
- Favicon: single app icon (svg removed), sha256-pinned PNG, `public/brand` copy identical.
- Source/copy discipline: `cmp ../design-system/pdp-audit/tokens.css styles/tokens.css` = SAME.
- Host guard: `proxy.ts` has no matcher, so `/design-system` is covered; route is `noindex`, absent from `components/shell` and `lib/ui` nav.

### Actions In Order
1. W1: fix or wire `dialog-classes` (comments are factually wrong today).
2. W3: refresh `color-tokens.md` + stale dark-mode comments in source tokens.css (then `cp`, `cmp`).
3. W2: decide 40 vs 44 desktop sizes; record in DESIGN.md and `docs/design-system.md:84`.
4. W4: remove or justify the scrollbar block.
5. W5 + S6: add phase-11 todos (legacy block, test lists, delete /design-system + helper); tick phase-00/01 boxes; scope the phase-01 diff criterion.
6. W6: error-text on mint (test pair + token/usage).
7. S1-S4 in phase 02/03 or a fixup commit.
8. Before commit: run full `npm test` and `T=bui; npm run ${T}ld` (not run by me); commit DESIGN.md separately per phase-00 step 8.

### Numbers
- Type check: tsc --noEmit exit 0. Lint (touched dirs): 0 findings.
- Tests I ran: 387 pass / 2 skipped (53 files). Full suite, build, E2E/axe: not run.
- Test coverage %: not measured. Business-dir files changed in working tree: 0.

### Still Unresolved
- Plugin install/version (phase 00 step 1) and the user's `ok` gate are claims in the todo list; I cannot verify them from the repo.
- Probe `P` count at 0 for /design-system and axe on the new page: not re-verified.
- Is Vi on Windows (affects W4 severity)? Unknown.

**Verdict: 8/10. Status: DONE_WITH_CONCERNS** (no critical; safe to commit after W1 and W3 text fixes, the rest can follow in phase 02/03/11).
