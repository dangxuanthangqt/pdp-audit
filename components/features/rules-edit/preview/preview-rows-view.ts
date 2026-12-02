// What the preview table draws, as data (pure): the rows grouped by product in the server's order, each row marked
// changed when its status or reason differs. A row is shown when it changed or when it does not pass (the rows a person
// reads); a product whose every check passes or is skipped, unchanged, gets one quiet line with how many checks that is.

import type { PreviewRow, PreviewRowsAnswer } from './preview-api-client';

/** Statuses that need no look when they stay as they are. */
const QUIET = new Set(['PASS', 'SKIPPED']);

export interface PreviewRowView extends PreviewRow {
  changed: boolean;
}

export interface PreviewProductView {
  handle: string;
  title: string | null;
  /** The rows to draw (may be empty: then only `quiet` is said). */
  rows: PreviewRowView[];
  /** Checks of this product not drawn: passing or skipped, unchanged. */
  quiet: number;
  changed: boolean;
  /** Signed off as Done: its results will not follow the change by themselves. */
  done: boolean;
}

export const isChanged = (r: PreviewRow): boolean => r.before.status !== r.after.status || r.before.reason !== r.after.reason;

export function previewProducts(answer: PreviewRowsAnswer): PreviewProductView[] {
  const done = new Set(answer.done);
  const byHandle = new Map<string, PreviewProductView>();
  for (const row of answer.rows) {
    let product = byHandle.get(row.handle);
    if (!product) byHandle.set(row.handle, (product = { handle: row.handle, title: row.title, rows: [], quiet: 0, changed: false, done: done.has(row.handle) }));
    const changed = isChanged(row);
    product.changed ||= changed;
    if (changed || !QUIET.has(row.before.status)) product.rows.push({ ...row, changed });
    else product.quiet += 1;
  }
  return [...byHandle.values()];
}
