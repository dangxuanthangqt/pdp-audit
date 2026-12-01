// Plain (server-safe) module: constants exported from a 'use client' file reach Server Components as client references,
// not strings, so the modal classes live here. Today only the /design-system preview uses them; ConfirmDialog
// (components/features/shared/confirm-dialog.tsx) still draws its old box and adopts these classes in phase 03.

/**
 * evon:ui-ux modal frame (layouts/overlay.md): white surface, hairline border, the modal shadow (the only in-app shadow, M15),
 * card radius (20px, Mint sương), p-6, max-w-md, centred; opens with opacity + scale 95 -> 100 in 150ms ease-out. Title text-lg semibold,
 * description mt-2 text-sm/6 muted, buttons bottom-right (stacked full width under sm). Exported so every modal can draw the
 * same box (the /design-system preview now, ConfirmDialog from phase 03); add the fixed positioning where it is mounted.
 */
export const dialogPanelClasses =
  'flex w-[min(28rem,calc(100vw-2rem))] flex-col rounded-card border border-border bg-surface p-6 text-foreground shadow-modal';
export const dialogPositionClasses =
  'fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 animate-[dialog-in_var(--motion-base)_var(--motion-ease)]';
export const dialogTitleClasses = 'text-lg font-semibold text-heading';
export const dialogDescriptionClasses = 'mt-2 text-sm/6 text-pretty text-muted-foreground';
export const dialogFooterClasses = 'mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end';
