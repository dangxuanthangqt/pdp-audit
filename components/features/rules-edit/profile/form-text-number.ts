// Numbers typed into the form. The form never decides what is valid: text that reads as a number goes out as the number
// (12.99 and 12,99 alike), anything else goes out as typed and the server refuses it with its sentence under the box.

const NUMBER = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i;

/** A comma followed by exactly three digits reads as a thousands separator ("1,234"), not as 1.234: that is no price the person meant. */
const THOUSANDS = /,\d{3}(?!\d)/;

/**
 * Text → number when it reads as one ("12.99" and "12,99" alike), else the text itself (also ''), for the server to refuse.
 * "1,234" is text on purpose: read as 1.234 it would be a valid, wrong price that only the review could catch.
 */
export function readNumber(text: string): number | string {
  const trimmed = text.trim();
  return NUMBER.test(trimmed) && !THOUSANDS.test(trimmed) ? Number(trimmed.replace(',', '.')) : text;
}

/** Number → the text a person would type (`String(12.99)` is "12.99" and reads back as 12.99). */
export const numberText = (value: unknown): string => (typeof value === 'number' ? String(value) : '');
