// Where an issue of the server lands in the form. A path is in the history's grammar (lib/rules/history/rule-path.ts):
// a list element by its natural key when that is unique, else by index; a map entry by its key; a word by the word. The
// path is resolved against the value that was SENT and to the row ids the form had when it sent (`RowIndex`), so what is
// typed or reordered afterwards never moves a message to another row. A field is named by its template (the schema's
// path: `price.packs[].size`, `price.variants.*.license`, the same strings `formFieldDescriptors` lists) and, inside a
// row, the row id. An issue without a field of its own goes to the nearest field above it; with none it is an orphan.

import { parseRulePath, formatRulePath, type RulePathSegment } from '@/lib/rules/history/rule-path';
import { selectorOf } from '@/lib/rules/history/rule-value-diff';
import type { IssueView } from '../review/draft-api-types';
import type { ProfileForm } from './profile-form-model';

/**
 * Row ids of each list, and the key and row id of each map entry, in the order they were sent. A list inside the row of another
 * list or map (a person's words, an occasion's keywords) is under `<path>#<id of that row>`.
 */
export interface RowIndex {
  lists: Readonly<Record<string, readonly string[]>>;
  maps: Readonly<Record<string, readonly { key: string; rid: string }[]>>;
}
export interface Located {
  template: string;
  rid: string | null;
}

export function rowIndexOf(form: ProfileForm): RowIndex {
  const { price } = form;
  const ids = (rows: readonly { rid: string }[]) => rows.map((r) => r.rid);
  const pairs = (rows: readonly { rid: string; key: string }[]) => rows.map((r) => ({ key: r.key, rid: r.rid }));
  return {
    lists: {
      notes: ids(form.notes),
      'name.patterns': ids(form.name.patterns),
      'price.title_variants': ids(price.titleVariants),
      'price.manual_prices': ids(price.manualPrices),
      'price.packs': ids(price.packs),
      'price.fixed_by_pack_size': ids(price.fixedBySize),
      'price.by_pack_size': ids(price.bySize),
      'price.card_bouquet_bundles': ids(price.bundles),
      'price.allowed.non_license': ids(price.nestingAllowed),
    },
    // A map is listed only while its method is chosen: with another method the same path is a plain object (wreath_age `price.variants`).
    maps: {
      ...(price.method === 'variants' && { 'price.variants': pairs(price.variants) }),
      ...(price.method === 'by_variant_keyword' && { 'price.by_variant_keyword': pairs(price.byKeyword) }),
    },
  };
}

export const fieldAddress = (template: string, rid: string | null): string => (rid === null ? template : `${template}#${rid}`);

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Position of the element a path segment names in the list that was sent (-1: none). */
function elementIndex(list: readonly unknown[], listName: string | undefined, seg: RulePathSegment): number {
  if ('index' in seg) return seg.index;
  const wanted = formatRulePath([seg]);
  return list.findIndex((el) => {
    const selector = selectorOf(listName, el);
    return selector !== null && formatRulePath([selector]) === wanted;
  });
}

/** The field an issue path belongs to, or null (no field at or above it). `known`: the templates the form has a field for. */
export function locateIssuePath(path: string, sent: unknown, index: RowIndex, known: ReadonlySet<string>): Located | null {
  let segments: RulePathSegment[];
  try {
    segments = parseRulePath(path);
  } catch {
    return null;
  }
  const steps: Located[] = [{ template: '', rid: null }];
  let [template, rid, current, listName]: [string, string | null, unknown, string | undefined] = ['', null, sent, undefined];
  for (const seg of segments) {
    if ('key' in seg) {
      const entries = index.maps[template];
      if (entries) {
        const row = entries.find((e) => e.key === seg.key);
        if (!row) break;
        [template, rid] = [`${template}.*`, row.rid];
      } else {
        template = template ? `${template}.${seg.key}` : seg.key;
      }
      current = isObject(current) && Object.hasOwn(current, seg.key) ? current[seg.key] : undefined;
      listName = seg.key;
    } else {
      const rows: readonly string[] | undefined = index.lists[template] ?? (rid === null ? undefined : index.lists[`${template}#${rid}`]);
      if (!Array.isArray(current) || !rows) break;
      const at = elementIndex(current, listName, seg);
      if (at < 0 || at >= rows.length) break;
      [template, rid, current, listName] = [`${template}[]`, rows[at]!, current[at], undefined];
    }
    steps.push({ template, rid });
  }
  return steps.reverse().find((s) => s.template !== '' && known.has(s.template)) ?? null;
}

export interface SplitIssues {
  byAddress: Map<string, IssueView[]>;
  /** Issues of this profile that no field can show. */
  orphan: IssueView[];
  /** Issues of other profiles (e.g. a name pattern another profile has too). */
  other: IssueView[];
  errors: number;
  warnings: number;
}

/** Sort the issues of one answer: to their fields, to the orphans, to the other profiles. `ownUnits`: the unit keys of this profile (old and new when renamed). */
export function splitIssues(issues: readonly IssueView[], sent: unknown, index: RowIndex, known: ReadonlySet<string>, ownUnits: readonly string[]): SplitIssues {
  const out: SplitIssues = { byAddress: new Map(), orphan: [], other: [], errors: 0, warnings: 0 };
  for (const issue of issues) {
    if (issue.severity === 'info') continue;
    if (issue.severity === 'error') out.errors++;
    else out.warnings++;
    if (!ownUnits.includes(issue.unit)) {
      out.other.push(issue);
      continue;
    }
    const at = locateIssuePath(issue.path, sent, index, known);
    if (!at) {
      out.orphan.push(issue);
      continue;
    }
    const key = fieldAddress(at.template, at.rid);
    out.byAddress.set(key, [...(out.byAddress.get(key) ?? []), issue]);
  }
  return out;
}
