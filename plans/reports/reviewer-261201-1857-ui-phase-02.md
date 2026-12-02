# Review: UI phase 02 (app shell + drawer + toast restyle)

Scope: 16 tracked files + drawer-and-toast-demo.tsx. Depth: full read of nav-sidebar, toast, drawer, app-shell, open-collection-bar, banner, globals.css keyframes, error pages; diff skim of breadcrumbs/page-header/pages/test.

## Critical
None. Behaviour contracts (GET /open, name=ref, required, role=search, aria-label, id=open-ref, aria names, 5 s auto-dismiss, errors persist) verified 1:1.

## Warning
W1 components/ui/toast.tsx:~101 (region className) - under sm the toast stack is fixed top-4 / z-60 and covers the shell top bar (menu toggle at the right, logo) and the Drawer header close button (Drawer is w-full under sm). Error toasts never auto-dismiss, so an error raised from a Drawer (the demo does exactly that) or any page hides the hamburger / drawer X until the user dismisses the toast. Esc still works; touch users must hit the toast's X first.
Fix: keep top placement but offset below the bar: `top-[calc(3.5rem+0.5rem)]` (top bar is h-14) - clears hamburger; Drawer header still overlapped, so either accept (Esc + toast X) or put the toast stack at bottom on all widths with `bottom-[max(1rem,env(safe-area-inset-bottom))]` and drop the "bottom belongs to form button" rule for toasts only. Decide + record in design-system.md.

W2 components/shell/nav-sidebar.tsx:25-31 - Esc closes the menu but focus is not returned. If focus is on a nav link, the panel turns visibility:hidden after 350 ms and focus drops to body (keyboard user loses place; also same after link click if navigation is slow). Fix: keep a ref on the toggle; in the Esc handler call `toggleRef.current?.focus()` (only when document.activeElement is inside #primary-nav). Overlay click: focus is already on the toggle or body, fine.

## Suggestion
S1 nav-sidebar.tsx:25 - menu stays open when pathname changes without a link click (browser back/forward, programmatic push). Close on route change, using the render-time pattern (React 19 lint forbids setState in effect): `const [prev,setPrev]=useState(pathname); if(prev!==pathname){setPrev(pathname);setOpen(false);}`.
S2 nav-sidebar.tsx:13-14 - reduced-motion block (globals.css:204) shortens transition-duration but not transition-delay, so `visibility_0s_linear_350ms` still keeps closed links focusable for 350 ms. Harmless visually; if you want strict, add `transition-delay: 0s !important` to the reduced block (then both delays vanish; safe because durations are ~0).
S3 nav-sidebar.tsx:56 - open sheet is non-modal: Tab past the last link lands on page content hidden behind the scrim, body scroll not locked. Acceptable for a nav sheet; if the scrim is meant to read as modal, add `inert` to the main column while open (or Tab-wrap). Low priority.
S4 toast.tsx - no safe-area inset on fixed top-4 / bottom-4 (notched devices only matter if viewport-fit=cover is set; it is not). No action unless that changes.
S5 breadcrumbs.tsx:21-25 - current-page crumb is now truncated at 12rem with the full name only in `title`; touch users cannot read a long product name (was wrap-anywhere). Spec-driven (breadcrumb.md), so just note: page h1 repeats the name, so no information loss.
S6 toast.tsx:AUTO_DISMISS - no pause on hover/focus (pre-existing, WCAG 2.2.1 only strictly requires it for time limits that cannot be extended). Not a regression.
S7 open-collection-bar.tsx:23-27 - Input primitive keeps `md:h-10` (h-auto only overrides base), so at md+ the input is 40 px inside a frame whose min-h is 40 + 2 px border -> ~42 px pill, not 40. Cosmetic. Use `h-auto md:h-auto`.

## Checked and fine (focus areas)
- Mobile menu: Esc, scrim click, link click all setOpen(false). Closed nav is `max-lg:invisible` -> out of tab order and a11y tree; `visibility` flips after 350 ms (close) and immediately on open (SHEET_OPEN transition omits visibility), so no flash. At lg all sheet classes are max-lg-scoped; toggle/scrim lg:hidden, no stale state effect. Open state surviving a resize round-trip is harmless.
- Stacking: aside z-30 context holds header z-50 / scrim z-40 / nav z-40; Radix scrim z-40 + content z-50 sit above, toast z-60 above all, skip link z-50 is outside aside. Consistent.
- Toast timing: leave at 4800 ms + 200 ms animation, removal at 5000 ms, so exit finishes exactly at removal; `forwards` holds opacity 0 until unmount. dismiss() clears both timers; click on X within the 200 ms window is safe. Errors get no timers. Cap eviction leaves orphan timers whose callbacks are no-ops (pre-existing). Stable keys, so ENTER does not replay when siblings change; ENTER->LEAVE swaps animation-name so exit starts cleanly. twMerge keeps the sm: pair intact (verified).
- Drawer: Radix Presence waits on keyframes; both directions are @keyframes. twMerge verified: `bg-scrim/15` replaces `/40`, variant animations win over the base fade-in by specificity in closed state.
- Reduced motion: global block sets animation-duration 0.01ms, so every new keyframe still fires animationend (Presence unmounts) and the toast exit completes; sheet/scrim transitions go to ~0 (see S2 for the delay nit). No new keyframe escapes the block.
- aria: toast region keeps role=region + aria-live=polite + label; items have no extra roles; banner roles unchanged (status/alert). Nav toggle aria-expanded/controls kept. Overlay div is aria-hidden with click only (no keyboard dup needed since Esc exists).
- Server/client: AppShell + OpenCollectionBar + Banner are server-safe; NavSidebar/Breadcrumbs/Toast/Drawer client. global-error imports Button (no provider dependency) + next/image unoptimized: safe, since it renders outside ToastProvider.
- Open form moved from two pages to the shell: no remaining importers of the old path (grep). One #open-ref per page.
- Tokens used by new classes (radius-sidebar, shadow-card/popover/modal, surface-overlay, item-hover, border-control, focus, heading) all exist in tokens.css, so no silently-dropped utilities (Tailwind v4 would not error).
- Files < 200 lines.

## Done well
Exit-inside-budget timing comment, visibility-delay trick to drop closed links from tab order, keyframes (not transitions) for Presence, test selector kept in sync, banner cluster centring, no-JS-safe GET form retained.

## Actions in order
1. W1 decide toast placement under sm (offset or bottom) and record it.
2. W2 return focus to the toggle on Esc.
3. S1 close menu on pathname change.
4. S2/S7 optional polish.

Unresolved: whether toast-over-top-bar under sm is an accepted spec trade-off (shell.md / overlay.md not re-read for that clause).

Status: DONE_WITH_CONCERNS (no critical; 2 warnings)
