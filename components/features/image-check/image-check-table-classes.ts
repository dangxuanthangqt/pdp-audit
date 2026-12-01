// Plain module (no 'use client'): the server AccuracyTable and the client ProgressPanel both read these. A constant
// exported from a 'use client' file reaches a server component as a client reference, not a string.

/** Header cell of the image-check tables, the same look as DataTable / DETAIL_TH: xs, medium, muted, on a hairline. */
export const TABLE_TH = 'border-b border-border bg-surface px-3 py-2 align-bottom text-xs font-medium whitespace-nowrap text-muted-foreground';
/** Row header (first column), pinned while the table scrolls sideways; bg-surface so the scrolled cells pass under it. */
export const TABLE_ROW_TH = 'sticky left-0 z-[1] bg-surface px-3 py-2 text-left font-medium text-foreground';
/** A number cell: right-aligned, tabular figures. */
export const TABLE_NUM_TD = 'num px-3 py-2 text-right whitespace-nowrap';
