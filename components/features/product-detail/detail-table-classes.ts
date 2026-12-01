/**
 * Table look shared by the checks and history tables, matched to DataTable (data-table.tsx): muted xs header on a hairline,
 * px-3 cells (DETAIL_WRAP_TD also breaks long unbroken tokens, URLs and diffs, so they do not spill into the next cell
 * of a fixed-width table; the auto-width history table keeps plain cells so its badges stay whole); the first column is
 * pinned (bg-inherit follows the row) so the check name stays while scrolling. Plain strings, no 'use client', so both
 * the client checks table and the server history table can import them.
 */
export const DETAIL_TH = 'border-b border-border bg-surface px-3 py-2 text-left align-bottom text-xs font-medium text-muted-foreground';
export const DETAIL_TD = 'px-3 py-2 align-top';
export const DETAIL_WRAP_TD = `${DETAIL_TD} wrap-anywhere`;
export const DETAIL_PIN = 'sticky left-0 z-[1] bg-inherit';
