# Reviewer — group B fix round (ec7e9ac..0fdafab)

Verdict REWORK (minor), 9.3/10, 0 critical, 1 Medium, 5 Low. Verdict file not written. (Persisted by controller.)

Gates at HEAD: tsc 0, eslint 0, npm test 1211/1211, test:ported 249 NotImplementedYet only, check:port-map 249/249, build ok, hex 0 (positive control 76).
Differential vs CPython 3.12.9: difflib 3,600×2 modes, html.unescape 4,000, json.dumps indent 1,500 → 0 diffs. İ/ı IGNORECASE deviation confirmed as documented.

W1–W7, W9 resolved (W9 real-browser run not reproduced by reviewer); W8 partial.

## M1 (Medium, reproduced)
Toast X clicked while a Drawer/Lightbox is open also closes the dialog (toast region is outside Radix Dialog.Content → onInteractOutside dismisses). Fix: in drawer.tsx and image-lightbox.tsx `onInteractOutside={(e)=>{ if ((e.target as Element).closest('[aria-label="Thông báo"]')) e.preventDefault(); }}` + click test. Document keyboard unreachability of toasts while a modal focus trap is active.

## Low
- L1 useVirtualizer lacks getItemKey → index-keyed size cache drifts after sort/filter. Use `getItemKey: i => rows[i].id`.
- L2 pruning on transient empty data wipes selection — document.
- L3 inline getRowId rebuilds Set per scroll render — document stable getRowId.
- L4 toast cap slice(-MAX) may drop unread errors — evict oldest non-error first.
- L5 readFileSync outside try (load-rule-file.ts:118) → raw error; wrap in RuleFileError.

## For later phases
Frozen rules: slice() before sort/push (phase 04). No global-error.tsx (phase 08). loadAllRules not wired into any page yet (phase 08). FilterBar boolean toggles, remotePatterns pathname, /api/rules path guard (08/09). Schema owner to import JOB_STATUSES from lib/domain/job-status.ts.
