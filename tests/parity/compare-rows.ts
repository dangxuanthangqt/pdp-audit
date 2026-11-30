// Row-level parity: every (handle, check_item) result of the port against the Python golden row, on all six
// stored fields. basis/detail are compared as the golden exporter wrote them: json.dumps(sort_keys, ensure_ascii=False).

import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import type { CheckResult } from '@/lib/checks/model';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';

export const FIELDS = ['status', 'reason', 'site_value', 'rule_text', 'basis', 'detail'] as const;
export type Field = (typeof FIELDS)[number];

export type ParityRow = { handle: string; check_item: string } & Record<Field, string>;

const dumps = (v: unknown): string => pyJsonDumps(v, { sortKeys: true, ensureAscii: false });
export const rowKey = (handle: string, item: string): string => `${handle}\t${item}`;

export function toParityRow(handle: string, r: CheckResult): ParityRow {
  return {
    handle, check_item: r.check_item, status: r.status, reason: r.reason, site_value: r.site_value, rule_text: r.rule_text,
    basis: dumps(r.basis), detail: dumps(r.detail),
  };
}

/** Golden rows (check-results*.jsonl) by (handle, check_item). */
export function readGoldenRows(file: string): Map<string, ParityRow> {
  const out = new Map<string, ParityRow>();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line) as ParityRow;
    out.set(rowKey(r.handle, r.check_item), r);
  }
  return out;
}

export interface FieldDiff {
  handle: string;
  check_item: string;
  field: Field;
  expected: string;
  actual: string;
}

export interface CompareOutcome {
  /** Rows present on both sides. */
  compared: number;
  diffs: FieldDiff[];
  /** Golden rows the port did not produce / rows the port produced that are not in the golden set. */
  missing: string[];
  extra: string[];
}

export function compareRows(expected: ReadonlyMap<string, ParityRow>, actual: Iterable<ParityRow>): CompareOutcome {
  const seen = new Set<string>();
  const outcome: CompareOutcome = { compared: 0, diffs: [], missing: [], extra: [] };
  for (const a of actual) {
    const key = rowKey(a.handle, a.check_item);
    seen.add(key);
    const e = expected.get(key);
    if (!e) {
      outcome.extra.push(key);
      continue;
    }
    outcome.compared++;
    for (const field of FIELDS) {
      if (a[field] !== e[field]) outcome.diffs.push({ handle: a.handle, check_item: a.check_item, field, expected: e[field], actual: a[field] });
    }
  }
  for (const key of expected.keys()) if (!seen.has(key)) outcome.missing.push(key);
  return outcome;
}

const AllowedDiff = z.strictObject({
  handle: z.string().min(1),
  check_item: z.string().min(1),
  field: z.enum(FIELDS),
  /** Why the difference is Python-side nondeterminism (with the proof: e.g. the PYTHONHASHSEED runs). */
  reason: z.string().min(10),
  approved_by: z.string().min(1),
});
const AllowedDiffsFile = z.strictObject({ allowed: z.array(AllowedDiff).nullable() });
export type AllowedDiff = z.output<typeof AllowedDiff>;

export const ALLOWED_DIFFS_FILE = path.join(import.meta.dirname, 'allowed-diffs.yaml');

export function readAllowedDiffs(file: string = ALLOWED_DIFFS_FILE): AllowedDiff[] {
  return AllowedDiffsFile.parse(parse(fs.readFileSync(file, 'utf8'))).allowed ?? [];
}

/** Split diffs into those listed in allowed-diffs.yaml and the unexplained rest. */
export function splitAllowed(diffs: readonly FieldDiff[], allowed: readonly AllowedDiff[]): { unexplained: FieldDiff[]; allowed: FieldDiff[] } {
  const ok = new Set(allowed.map((a) => `${rowKey(a.handle, a.check_item)}\t${a.field}`));
  const out = { unexplained: [] as FieldDiff[], allowed: [] as FieldDiff[] };
  for (const d of diffs) (ok.has(`${rowKey(d.handle, d.check_item)}\t${d.field}`) ? out.allowed : out.unexplained).push(d);
  return out;
}
