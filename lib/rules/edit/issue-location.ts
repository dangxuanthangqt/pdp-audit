// Where a rule issue is, three ways:
//   display      `unit › path` in the history's path grammar (rule-path.ts): list elements by their key, stable across
//                a reorder (`product-types/lovepop-card › price.packs[size=3,subtype=light_up].size`)
//   filePointer  the place in the uploaded file with the real list indexes, to find it in a text editor
//                (`units[17].value.price.packs[2].size`); null without a file, for a unit the file does not hold, or
//                for an issue about something else (the catalog). A path that stops resolving points at its last part
//                that does. An issue about the file itself (unit `rules`) points at the file field it names. A unit
//                the file lists twice points at the repeat (the reader kept the first entry).
//   technical    the line to copy (formatIssue: English message)

import { formatRulePath, parseRulePath, type RulePathSegment } from '../history/rule-path';
import { selectorOf } from '../history/rule-value-diff';
import { RULE_FILE_INVALID } from '../rule-file/rule-file-format';
import { formatIssue, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';

/** One entry of the file's `units`, as written. */
export interface FileUnitValue {
  readonly unit: string;
  readonly value: unknown;
}

export interface IssueLocation {
  readonly display: string;
  readonly filePointer: string | null;
  readonly technical: string;
}

/** readRuleFile's message for a repeated unit (pinned by prepare-rule-change-file-guards.test.ts). */
const LISTED_TWICE = 'listed twice in the file';
const FILE_FIELD = /^(format|format_version|scope|exported_at|rules_version|units)(\[|\.|$)/;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

function elementIndex(list: unknown[], listName: string | undefined, seg: RulePathSegment): number {
  if ('index' in seg) return seg.index < list.length ? seg.index : -1;
  const wanted = formatRulePath([seg]);
  return list.findIndex((el) => {
    const sel = selectorOf(listName, el);
    return sel !== null && formatRulePath([sel]) === wanted;
  });
}

function pointerInto(value: unknown, path: string, start: string): string {
  let segments: RulePathSegment[];
  try {
    segments = parseRulePath(path);
  } catch {
    return start;
  }
  let out = start;
  let current = value;
  let listName: string | undefined;
  for (const seg of segments) {
    if ('key' in seg) {
      if (!isObj(current) || !Object.hasOwn(current, seg.key)) break;
      out += IDENTIFIER.test(seg.key) ? `.${seg.key}` : `[${JSON.stringify(seg.key)}]`;
      current = current[seg.key];
      listName = seg.key;
      continue;
    }
    if (!Array.isArray(current)) break;
    const i = elementIndex(current, listName, seg);
    if (i < 0) break;
    out += `[${i}]`;
    current = current[i];
    listName = undefined;
  }
  return out;
}

export function issueLocation(issue: RuleIssue, fileUnits?: readonly FileUnitValue[]): IssueLocation {
  const display = issue.path ? `${issue.unit} › ${issue.path}` : issue.unit;
  const technical = formatIssue(issue);
  if (issue.unit === WHOLE_RULES_UNIT) return { display, filePointer: FILE_FIELD.test(issue.path) ? issue.path : null, technical };
  const positions = (fileUnits ?? []).flatMap((u, i) => (u.unit === issue.unit ? [i] : []));
  const repeat = issue.code === RULE_FILE_INVALID && issue.message === LISTED_TWICE;
  const at = (repeat ? positions[1] : undefined) ?? positions[0] ?? -1;
  const filePointer = at < 0 ? null : pointerInto(fileUnits![at]!.value, issue.path, `units[${at}].value`);
  return { display, filePointer, technical };
}
