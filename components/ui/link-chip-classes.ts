// Plain (server-safe) module, like dialog-classes.ts: used by both Server and Client table components.

/**
 * Anything clickable inside a table cell (link to a product / collection / rule, in-row open-close link) is drawn as a
 * neutral outlined chip (option B, chosen 02/12): white fill, mint-grey hairline, 1px shadow, 6px radius. Neutral so it
 * never competes with the green PASS / red FAIL badges. Hover darkens the border and tints the fill.
 * Block-level layout (not flex) so `truncate` still works; py-[3px] + leading-4 + 1px border = 24px hit area.
 */
const BASE =
  'rounded-[6px] border border-link-chip-border bg-link-chip-bg font-medium text-link-chip no-underline shadow-link-chip transition-colors hover:border-link-chip-border-hover hover:bg-link-chip-bg-hover';

/** Short value: handle, SKU, count, rule id. One line, cut with "…" if wider than the cell (pass the value as `title`). */
export const LINK_CHIP = `${BASE} inline-block max-w-full truncate px-2 py-[3px] align-middle text-xs leading-4`;

/**
 * Product / collection name: one line that hugs the text, cut with "…" when longer than the column (user choice 02/12;
 * a wrapped chip either stretches to the column or splits into one box per line). Always pass the full name as `title`.
 * 20px line + 2px pad + border = 24px.
 */
export const LINK_CHIP_NAME = `${BASE} inline-block max-w-full truncate px-2 py-px align-top text-sm leading-5`;

/** Link that opens another site (new tab): add next to LINK_CHIP and put an ArrowUpRight icon (size-3) after the text. */
export const LINK_CHIP_EXTERNAL = 'inline-flex items-center gap-1 [&>svg]:opacity-70 hover:[&>svg]:opacity-100';
