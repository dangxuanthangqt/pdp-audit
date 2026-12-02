// What the UI shows of a finished job's `result` (jobs.result JSON, written by worker/jobs/*): the one-line message,
// then the report lines (check-access) and the lists a message only counts — re-opened products with their changes, PDP
// pages that could not be read, items skipped for an unexpected shape, Odoo warnings, lists that could not be read.
// The text is the worker's English wording (Python CLI); unknown or malformed parts are ignored, never thrown. The
// new Odoo values of an odoo-load job (`unknownValues` ≤ 50 + `unknownValuesTotal`, data only) are worded by the caller
// (`OdooValueWords`, `common.jobResult.odooValues`; Vietnamese by default); the field is its Odoo key, as the worker records it.

import { z } from 'zod';
import { formatInteger } from '@/i18n/format-integer';
import viCommon from '@/messages/vi/common.json';
import { fillPlainMessage } from './default-locale-text';

export interface JobResultView {
  message: string | null;
  lines: string[];
}

const MAX_ITEMS = 20;
/** The odoo-load job lists at most this many new values (lib/odoo-values UNKNOWN_VALUES_LIMIT); the total is given. */
const MAX_UNKNOWN_VALUES = 50;
const UnknownValue = z.object({ field: z.string(), value: z.string(), products: z.number() });
export type UnknownOdooValue = z.infer<typeof UnknownValue>;

/** The sentences of the new-Odoo-values block, in the UI language (the component builds them from its translator). */
export interface OdooValueWords {
  heading: (total: number) => string;
  value: (value: UnknownOdooValue) => string;
  more: (rest: number) => string;
}

const VI_ODOO = viCommon.jobResult.odooValues;
const DEFAULT_ODOO_WORDS: OdooValueWords = {
  heading: (total) => fillPlainMessage(VI_ODOO.heading, { shown: formatInteger(total) }),
  value: (v) => fillPlainMessage(VI_ODOO.value, { field: v.field, value: v.value, shown: formatInteger(v.products) }),
  more: (rest) => fillPlainMessage(VI_ODOO.more, { shown: formatInteger(rest) }),
};

const strings = z.array(z.string()).catch([]);
const ResultShape = z.object({
  message: z.string().nullable().catch(null).default(null),
  lines: strings.default([]),
  check: z.object({ reopened: z.array(z.tuple([z.string(), z.array(z.string())])).catch([]).default([]) }).nullable().catch(null).default(null),
  summary: z.object({ htmlErrors: strings.default([]), gridError: z.string().nullable().catch(null).default(null) }).nullable().catch(null).default(null),
  skipped: strings.default([]),
  warnings: strings.default([]),
  errors: strings.default([]),
  unknownValues: z.array(UnknownValue).catch([]).default([]),
  unknownValuesTotal: z.number().catch(0).default(0),
});

/** "Heading (n):" then the first MAX_ITEMS items indented, then "… n more". Nothing for an empty list. */
function block(heading: string, items: readonly string[]): string[] {
  if (!items.length) return [];
  const shown = items.slice(0, MAX_ITEMS).map((x) => `  ${x}`);
  const rest = items.length - MAX_ITEMS;
  return [`${heading} (${items.length}):`, ...shown, ...(rest > 0 ? [`  … ${rest} more`] : [])];
}

/** "New Odoo values (total):" then one sentence per listed value (indented), then "… and N more" for the ones not listed. */
function unknownValuesBlock(values: readonly UnknownOdooValue[], total: number, words: OdooValueWords): string[] {
  if (!values.length) return [];
  const shown = values.slice(0, MAX_UNKNOWN_VALUES);
  const all = Math.max(total, values.length);
  const rest = all - shown.length;
  return [
    words.heading(all),
    ...shown.map((v) => `  ${words.value(v)}`),
    ...(rest > 0 ? [`  ${words.more(rest)}`] : []),
  ];
}

/**
 * The result split by language: `reportLines` are the worker's English wording, `localLines` the new-Odoo-values block in
 * the UI language. The UI tags only the first as `lang="en"` (WCAG 3.1.2).
 */
export function jobResultParts(
  result: unknown,
  odooWords: OdooValueWords = DEFAULT_ODOO_WORDS,
): { message: string | null; reportLines: string[]; localLines: string[] } {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) return { message: null, reportLines: [], localLines: [] };
  const r = ResultShape.parse(result);
  const reopened = (r.check?.reopened ?? []).map(([key, changes]) => `${key}: ${changes.join('; ')}`);
  const reportLines = [
    ...r.lines,
    ...block('Re-opened because the content changed', reopened),
    ...block('PDP pages that could not be read', r.summary?.htmlErrors ?? []),
    ...(r.summary?.gridError ? [`Live grid: ${r.summary.gridError}`] : []),
    ...block('Skipped, unexpected shape', r.skipped),
    ...block('Warnings', r.warnings),
    ...block('Could not be read', r.errors),
  ];
  return { message: r.message, reportLines, localLines: unknownValuesBlock(r.unknownValues, r.unknownValuesTotal, odooWords) };
}

export function jobResultView(result: unknown, odooWords: OdooValueWords = DEFAULT_ODOO_WORDS): JobResultView {
  const { message, reportLines, localLines } = jobResultParts(result, odooWords);
  return { message, lines: [...reportLines, ...localLines] };
}
