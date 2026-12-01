// The business spec (docs/spec/*.md) and the rule catalog (rules/catalog/*.yaml) say the same thing (plan 261201-1055
// phase 08; docs/spec/06-mo-rong-quy-tac.md, section 9). The catalog owns `purpose` and `outcomes`; the spec copies them.
//
// (a) The rule codes the spec mentions == the catalog codes, both ways. A code is an uppercase token `PRE|PRICE|NAME|
//     DESC|SEASON|IMAGE-…` with no letter, digit or `-` glued to either end, so a prefix written `PRICE-REF-*` or
//     `NAME-…` is not a code. A `disabled` rule (taken out of the code, its code kept reserved) only has to be
//     mentioned somewhere; the section checks of (b) apply to `active` rules only.
// (b) Every active rule has exactly one heading (a line starting with `#`, outside code fences) that contains its code
//     (plain text search, no anchors or slugs). Its section runs from that heading to the next heading of the same or a
//     higher level, or to the next heading that contains any rule code, whichever comes first. The section holds the
//     line `Mục đích: <purpose>` with the catalog purpose verbatim, and the statuses written in backticks in the
//     `Trạng thái` column of every table of the section are exactly the statuses of `outcomes`.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUSES } from '@/lib/checks/model';
import type { CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';

const SPEC_DIR = path.join(process.cwd(), 'docs', 'spec');
const CODE = /(?<![A-Za-z0-9-])(?:PRE|PRICE|NAME|DESC|SEASON|IMAGE)(?:-[A-Z0-9]+)+(?![A-Za-z0-9-])/g;
const STATUS_IN_BACKTICKS = new RegExp(`\`(${STATUSES.join('|')})\``, 'g');
const STATUS_COLUMN = 'Trạng thái';

interface SpecLine {
  readonly file: string;
  readonly text: string;
  /** Heading level (1–6), or 0 for a line that is not a heading. */
  readonly level: number;
}

interface RuleSection {
  readonly heading: SpecLine;
  readonly lines: readonly string[];
}

function readSpec(dir: string = SPEC_DIR): SpecLine[] {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  return files.flatMap((file) => {
    let inFence = false;
    return fs.readFileSync(path.join(dir, file), 'utf8').split('\n').map((text): SpecLine => {
      if (text.trimStart().startsWith('```')) inFence = !inFence;
      const heading = inFence ? null : /^(#{1,6})\s/.exec(text);
      return { file, text, level: heading ? heading[1]!.length : 0 };
    });
  });
}

const codesIn = (text: string): string[] => text.match(CODE) ?? [];

/** The headings that contain `code`, each with the lines of its section. */
function sectionsOf(spec: readonly SpecLine[], code: string): RuleSection[] {
  const out: RuleSection[] = [];
  spec.forEach((line, i) => {
    if (!line.level || !codesIn(line.text).includes(code)) return;
    const lines: string[] = [];
    for (let j = i + 1; j < spec.length; j++) {
      const next = spec[j]!;
      if (next.file !== line.file) break;
      if (next.level && (next.level <= line.level || codesIn(next.text).length)) break;
      lines.push(next.text);
    }
    out.push({ heading: line, lines });
  });
  return out;
}

/** Cells of a table row; `\|` inside a cell is not a separator. */
const cellsOf = (row: string): string[] =>
  row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());

const isSeparatorRow = (row: string): boolean => /^\|[\s|:-]+\|?$/.test(row.trim());

/** Statuses in backticks in the `Trạng thái` column of every table of the section. */
function statusesOf(lines: readonly string[]): Set<string> {
  const found = new Set<string>();
  let column = -1;
  let inTable = false;
  for (const line of lines) {
    if (!line.trimStart().startsWith('|')) {
      inTable = false;
      continue;
    }
    if (!inTable) {
      inTable = true;
      column = cellsOf(line).indexOf(STATUS_COLUMN);
      continue;
    }
    if (column < 0 || isSeparatorRow(line)) continue;
    for (const m of (cellsOf(line)[column] ?? '').matchAll(STATUS_IN_BACKTICKS)) found.add(m[1]!);
  }
  return found;
}

const sorted = (xs: Iterable<string>): string[] => [...xs].sort();

describe('the section helpers (the check itself)', () => {
  it('finds codes only as whole tokens', () => {
    expect(codesIn('PRICE-REF-PACK, `PRICE-REF-PACK-SIZE`, PRICE-REF-*, NAME-…, pre-check, XPRE-A')).toEqual(['PRICE-REF-PACK', 'PRICE-REF-PACK-SIZE']);
  });

  it('ends a section at a same-level heading or at a heading with a code, and reads the status column only', () => {
    const doc = [
      '## 1. A (NAME-N1)', 'Mục đích: x', '### 1.1 sub', '| # | Trạng thái | Lý do |', '|---|---|---|', '| 1 | `PASS` | `FAIL` in reason |',
      '| 2 | `MANUAL` hoặc `SKIPPED` | – |', '', '| Kết quả |', '|---|', '| `NO_REFERENCE` |', '### 1.2 B (NAME-N2)', '| Trạng thái |', '|---|', '| `FAIL` |',
    ].map((text) => ({ file: 'x.md', text, level: /^(#+)\s/.exec(text)?.[1]?.length ?? 0 }));
    const [one] = sectionsOf(doc, 'NAME-N1');
    expect(one!.lines).toContain('### 1.1 sub');
    expect(one!.lines).not.toContain('| `FAIL` |');
    expect(sorted(statusesOf(one!.lines))).toEqual(['MANUAL', 'PASS', 'SKIPPED']);
    expect(cellsOf('| `a\\|b` | c |')).toEqual(['`a\\|b`', 'c']);
  });
});

describe('spec and rule catalog in sync', () => {
  const { rules, issues } = readCatalogYaml();
  const spec = readSpec();
  const active = rules.filter((r) => r.status === 'active');

  it('reads the whole catalog', () => {
    expect(issues).toEqual([]);
    expect(active.length).toBeGreaterThan(0);
  });

  it('mentions exactly the catalog codes (both ways)', () => {
    const inSpec = new Set(spec.flatMap((l) => codesIn(l.text)));
    const inCatalog = new Set(rules.map((r) => r.id));
    expect(sorted([...inSpec].filter((c) => !inCatalog.has(c))), 'codes in the spec that the catalog does not have').toEqual([]);
    expect(sorted([...inCatalog].filter((c) => !inSpec.has(c))), 'catalog codes the spec never mentions').toEqual([]);
  });

  it.each(active.map((r): [string, CatalogRule] => [r.id, r]))('%s: one heading, its purpose verbatim, its statuses', (id, rule) => {
    const sections = sectionsOf(spec, id);
    expect(sections.map((s) => `${s.heading.file}: ${s.heading.text}`), `headings containing ${id}`).toHaveLength(1);
    const { lines } = sections[0]!;
    expect(lines.map((l) => l.trim()), `"Mục đích:" line of ${id}`).toContain(`Mục đích: ${rule.purpose}`);
    expect(sorted(statusesOf(lines)), `statuses in the "${STATUS_COLUMN}" column of ${id}`).toEqual(sorted(new Set(rule.outcomes.map((o) => o.status))));
  });
});
