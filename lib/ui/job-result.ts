// What the UI shows of a finished job's `result` (jobs.result JSON, written by worker/jobs/*): the one-line message,
// then the report lines (check-access) and the lists a message only counts — re-opened products with their changes, PDP
// pages that could not be read, items skipped for an unexpected shape, Odoo warnings, lists that could not be read.
// The text is the worker's English wording (Python CLI); unknown or malformed parts are ignored, never thrown. The
// new Odoo values of an odoo-load job (`unknownValues` ≤ 50 + `unknownValuesTotal`, data only) are worded here in
// Vietnamese (plan 261201-1558 phase 10); the field is its Odoo key, as the worker records it.

import { z } from 'zod';

export interface JobResultView {
  message: string | null;
  lines: string[];
}

const MAX_ITEMS = 20;
/** The odoo-load job lists at most this many new values (lib/odoo-values UNKNOWN_VALUES_LIMIT); the total is given. */
const MAX_UNKNOWN_VALUES = 50;
const strings = z.array(z.string()).catch([]);
const ResultShape = z.object({
  message: z.string().nullable().catch(null).default(null),
  lines: strings.default([]),
  check: z.object({ reopened: z.array(z.tuple([z.string(), z.array(z.string())])).catch([]).default([]) }).nullable().catch(null).default(null),
  summary: z.object({ htmlErrors: strings.default([]), gridError: z.string().nullable().catch(null).default(null) }).nullable().catch(null).default(null),
  skipped: strings.default([]),
  warnings: strings.default([]),
  errors: strings.default([]),
  unknownValues: z.array(z.object({ field: z.string(), value: z.string(), products: z.number() })).catch([]).default([]),
  unknownValuesTotal: z.number().catch(0).default(0),
});

/** "Heading (n):" then the first MAX_ITEMS items indented, then "… n more". Nothing for an empty list. */
function block(heading: string, items: readonly string[]): string[] {
  if (!items.length) return [];
  const shown = items.slice(0, MAX_ITEMS).map((x) => `  ${x}`);
  const rest = items.length - MAX_ITEMS;
  return [`${heading} (${items.length}):`, ...shown, ...(rest > 0 ? [`  … ${rest} more`] : [])];
}

/** "Giá trị Odoo mới (total):" then one sentence per listed value, then "… và N giá trị khác" for the ones not listed. */
function unknownValuesBlock(values: z.infer<typeof ResultShape>['unknownValues'], total: number): string[] {
  if (!values.length) return [];
  const shown = values.slice(0, MAX_UNKNOWN_VALUES);
  const all = Math.max(total, values.length);
  const rest = all - shown.length;
  return [
    `Giá trị Odoo mới (${all}):`,
    ...shown.map((v) => `  Odoo có giá trị ${v.field} mới: '${v.value}' (${v.products.toLocaleString('en-US')} sản phẩm)`),
    ...(rest > 0 ? [`  … và ${rest} giá trị khác`] : []),
  ];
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
    ...unknownValuesBlock(r.unknownValues, r.unknownValuesTotal),
  ];
  return { message: r.message, lines };
}
