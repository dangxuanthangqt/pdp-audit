// What the UI shows of a finished job's `result` (jobs.result JSON, written by worker/jobs/*): the one-line message,
// then the report lines (check-access) and the lists a message only counts — re-opened products with their changes, PDP
// pages that could not be read, items skipped for an unexpected shape, Odoo warnings, lists that could not be read.
// The text is the worker's English wording (Python CLI); unknown or malformed parts are ignored, never thrown.

import { z } from 'zod';

export interface JobResultView {
  message: string | null;
  lines: string[];
}

const MAX_ITEMS = 20;
const strings = z.array(z.string()).catch([]);
const ResultShape = z.object({
  message: z.string().nullable().catch(null).default(null),
  lines: strings.default([]),
  check: z.object({ reopened: z.array(z.tuple([z.string(), z.array(z.string())])).catch([]).default([]) }).nullable().catch(null).default(null),
  summary: z.object({ htmlErrors: strings.default([]), gridError: z.string().nullable().catch(null).default(null) }).nullable().catch(null).default(null),
  skipped: strings.default([]),
  warnings: strings.default([]),
  errors: strings.default([]),
});

/** "Heading (n):" then the first MAX_ITEMS items indented, then "… n more". Nothing for an empty list. */
function block(heading: string, items: readonly string[]): string[] {
  if (!items.length) return [];
  const shown = items.slice(0, MAX_ITEMS).map((x) => `  ${x}`);
  const rest = items.length - MAX_ITEMS;
  return [`${heading} (${items.length}):`, ...shown, ...(rest > 0 ? [`  … ${rest} more`] : [])];
}

export function jobResultView(result: unknown): JobResultView {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) return { message: null, lines: [] };
  const r = ResultShape.parse(result);
  const reopened = (r.check?.reopened ?? []).map(([key, changes]) => `${key}: ${changes.join('; ')}`);
  const lines = [
    ...r.lines,
    ...block('Re-opened because the content changed', reopened),
    ...block('PDP pages that could not be read', r.summary?.htmlErrors ?? []),
    ...(r.summary?.gridError ? [`Live grid: ${r.summary.gridError}`] : []),
    ...block('Skipped, unexpected shape', r.skipped),
    ...block('Warnings', r.warnings),
    ...block('Could not be read', r.errors),
  ];
  return { message: r.message, lines };
}
