// Who decided a rule value, when and on what basis. One shape for every editable unit and item: catalog rules
// (phase 01), product types and each of their price entries, shared lists and their entries. Only the latest decision
// is kept on the value; the full history is the change log (phase 03). The compiler drops every decision, so the
// checkers never see one.

import { z } from 'zod';

export const Decision = z.strictObject({
  /** "Vi", "Python tool", a developer name. */
  decided_by: z.string().min(1),
  /** YYYY-MM-DD; absent when the date is not known (e.g. "Port 1:1 from Python"). */
  decided_on: z.iso.date().optional(),
  /** Where it was decided: "chat", "PRICING_RULES.md", "Port 1:1 từ Python". */
  source: z.string().min(1),
  note: z.string().min(1).optional(),
});

/**
 * An entry of a word list (whitelists, keywords, language prefixes, …): the word itself, or `{value, decision}` when a
 * decision is recorded for it. A list stays short to read while single words can still carry a decision. The object
 * form always has a decision; without one, write the plain string (one spelling per value keeps the history clean).
 */
export const TextItem = z.union([z.string(), z.strictObject({ value: z.string(), decision: Decision })], {
  error: 'expected a string or { value, decision }',
});

export type Decision = z.output<typeof Decision>;
export type TextItem = z.output<typeof TextItem>;

/** The word of a list entry. */
export const textValue = (item: TextItem): string => (typeof item === 'string' ? item : item.value);
