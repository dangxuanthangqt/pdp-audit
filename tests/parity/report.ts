// Markdown diff report of a parity run, grouped by check item × field (tests/parity/out/, gitignored: it quotes
// product and Odoo data).

import fs from 'node:fs';
import path from 'node:path';
import type { CompareOutcome, FieldDiff } from './compare-rows';

export const OUT_DIR = path.join(import.meta.dirname, 'out');
const EXAMPLES = 5;

const clip = (s: string): string => (s.length > 300 ? `${s.slice(0, 300)}…` : s).replaceAll('|', '\\|').replaceAll('\n', '⏎');

export interface ParitySummary {
  label: string;
  products: number;
  outcome: CompareOutcome;
  unexplained: FieldDiff[];
  allowed: FieldDiff[];
}

export function renderReport(s: ParitySummary): string {
  const lines = [
    `# Parity report: ${s.label}`, '',
    `- products: ${s.products}`, `- rows compared: ${s.outcome.compared}`,
    `- field diffs: ${s.outcome.diffs.length} (unexplained ${s.unexplained.length}, allowed ${s.allowed.length})`,
    `- golden rows not produced: ${s.outcome.missing.length}`, `- rows not in the golden set: ${s.outcome.extra.length}`, '',
  ];
  const groups = new Map<string, FieldDiff[]>();
  for (const d of s.unexplained) {
    const k = `${d.check_item} × ${d.field}`;
    groups.set(k, [...(groups.get(k) ?? []), d]);
  }
  if (groups.size) lines.push('## Unexplained diffs by check item × field', '');
  for (const [k, ds] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
    lines.push(`### ${k} (${ds.length})`, '', '| handle | python | port |', '|---|---|---|');
    for (const d of ds.slice(0, EXAMPLES)) lines.push(`| ${d.handle} | ${clip(d.expected)} | ${clip(d.actual)} |`);
    lines.push('');
  }
  for (const [title, keys] of [['Golden rows not produced', s.outcome.missing], ['Rows not in the golden set', s.outcome.extra]] as const) {
    if (keys.length) lines.push(`## ${title}`, '', ...keys.slice(0, 50).map((k) => `- ${k.replace('\t', ' · ')}`), '');
  }
  return lines.join('\n');
}

/** Write `out/<name>.md` and return its path. */
export function writeReport(name: string, s: ParitySummary): string {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${name}.md`);
  fs.writeFileSync(file, renderReport(s));
  return file;
}
