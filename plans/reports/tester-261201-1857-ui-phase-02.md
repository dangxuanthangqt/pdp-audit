# Tester report: phase 02 app-shell restyle (uncommitted)

Work context: /Users/dang.xuan.thang/Desktop/Lovepop_audit/pdp-audit-web
Dev server: http://127.0.0.1:3000 (answered 200 at start, not restarted)
Build and E2E were not re-run (main session: build exit 0, E2E 13/13).

## Static and unit checks

| Check | Command | Exit | Result |
|---|---|---|---|
| Typecheck | `npm run typecheck` | 0 | clean |
| Lint | `npm run lint` | 0 | clean |
| Unit (UI + pages) | `npx vitest run --config vitest.required.ts tests/unit/ui tests/unit/pages` | 0 | 40 files, 334 tests passed, 0 failed (14.6s) |

## Browser checks (Playwright MCP, dev server)

### a. 375px menu on `/`

| Sub-check | Result | Observed |
|---|---|---|
| aria-expanded flips on toggle | PASS | `false` to `true`; label "Mở menu" to "Đóng menu" |
| Tab stays among menu items | FAIL | Tab order inside open menu: Dashboard, Collections, Season, Sản phẩm lệch nguồn, Nguồn dữ liệu · Jobs, Kiểm tra ảnh, Quy tắc, Báo cáo, Cài đặt. The next Tab goes to the page search INPUT behind the scrim, then the "Mở" button, then main content buttons. Focus leaves the menu. |
| Esc closes menu | PASS | `aria-expanded` back to `false` |
| Esc returns focus to toggle | PASS only when focus was on the toggle | Open then Esc with focus on toggle: focus on "Mở menu". |
| Esc returns focus to toggle (focus on a menu link) | FAIL | Focus on link "Collections" then Esc: `document.activeElement` = BODY. The link becomes `visibility: hidden` and the browser drops focus. |
| Overlay click closes | PASS | Scrim click at (340,600): `aria-expanded` false |
| Nav link click navigates and closes | PASS | Clicked "Collections" in menu: URL `/collections`, `aria-expanded` false |
| Closed menu links out of Tab order | PASS | Closed Tab order: skip link, "PDP Audit", "Mở menu", INPUT. Nav link computed `visibility: hidden`. |

Root cause (read from `components/shell/nav-sidebar.tsx`): the mobile menu is a
non-modal disclosure. It has a document `keydown` Escape listener that only calls
`setOpen(false)`. There is no focus trap, no `inert` on the background, and no
focus restore to the toggle. The drawer component does trap focus and restore
focus, so the gap is limited to the mobile nav.

Screenshot: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-1558-evondevkit-ui-ux-redesign/visuals/phase-02/tester/mobile-375-menu-open.png`

### b. 1280px sidebar on `/`

| Sub-check | Result | Observed |
|---|---|---|
| Lovepop mark loads | PASS | `img[src="/brand/lovepop-mark.png"]` complete=true, naturalWidth=180 |
| "PDP Audit" label | PASS | Brand link text "PDP Audit" |
| Active item aria-current | PASS | Dashboard has `aria-current="page"`; only that item has it |
| Mobile toggle hidden at lg | PASS | Toggle `display: none` at 1280px |

Screenshot: `/Users/dang.xuan.thang/Desktop/Lovepop_audit/plans/261201-1558-evondevkit-ui-ux-redesign/visuals/phase-02/tester/desktop-1280-home.png`

### c. Top bar open-collection search

| Sub-check | Result | Observed |
|---|---|---|
| Type `holiday-card-packs`, submit "Mở" | PASS | URL `/collections/holiday-card-packs`, title "holiday-card-packs · PDP Audit", h1 "Holiday Card Packs" |

Only the "Mở" button was clicked. No job or refresh buttons were touched.

### d. /design-system drawer and toasts

| Sub-check | Result | Observed |
|---|---|---|
| Drawer opens | PASS | Dialog "Chi tiết check" with `data-state="open"` |
| Drawer Tab trap | PASS | 6 Tabs stayed on the single "Đóng" button |
| Esc closes drawer | PASS | Dialog removed from DOM state |
| Focus returns to trigger | PASS | Focus on "Chi tiết" after Esc |
| Success toast auto-dismiss | PASS | "Đã lưu review" gone about 5.0s after click (5008 ms) |
| Error toast persists | PASS | "Không lưu được / API 500" still present after 12s |
| Error toast dismiss with ✕ | PASS | "Đóng thông báo" removed one error toast |

Deliberately not clicked: "Đã xếp job quét" (it may enqueue a real scan job).

Note: the "Hoàn tác Done?" dialog on this page is always rendered and is not the drawer. Probing for the drawer must use `data-state="open"`.

### e. prefers-reduced-motion: reduce

| Element | Result | Observed |
|---|---|---|
| Drawer | PASS | `animation-name: drawer-slide-in`, `animation-duration: 1e-05s`, no running animations |
| Toast | PASS | `animation-name: toast-in-bottom`, `animation-duration: 1e-05s`, no running animations |
| Mobile nav | PASS | `transition-duration: 1e-05s`, no running animations |

Emulation confirmed: `matchMedia('(prefers-reduced-motion: reduce)').matches === true`.

## Summary

- Static and unit: 3 of 3 pass (exit 0 each).
- Browser: 19 sub-checks. 16 pass, 3 fail. All failures are in 375px mobile menu focus handling (item a).
- Visual parity against the design was not part of this brief.

## Concerns

1. **Mobile menu focus management (item a, FAIL, blocking for the phase 02 contract).** The menu does not trap Tab and does not return focus to the toggle when Esc is pressed from inside it. Suggested fix for the implementer, not applied by me: when `open` is true, either make the background `inert` (or use the existing Dialog primitive for the mobile sheet), and on close via Esc or scrim, `focus()` the toggle button. Then add a unit or E2E assertion for the focus return. I did not edit any implementation file.
2. Vitest run prints a jsdom warning ("HTMLCanvasElement's getContext() not implemented"). It is harmless and predates this change, as far as I can tell from the output.
3. Reduced motion is implemented by shrinking durations to 1e-05s rather than removing the animation name. That meets the brief, but the animation still "runs" for 10 microseconds. Acceptable.
4. Not re-run here, per brief: build and E2E. The E2E suite did not cover the mobile Tab trap, which is why item a passed the main session's gate.

Status: DONE_WITH_CONCERNS
Summary: Typecheck, lint and 334 required unit tests pass. Browser checks pass for the desktop shell, search, drawer, toasts and reduced motion. The 375px mobile menu fails the focus-trap and Esc focus-return requirements.
Concerns/Blockers: see item 1 above. This needs an implementer fix before phase 02 can be called verified.
