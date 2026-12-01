// rules-sync/annotations.yaml: what the importer cannot read from the Python files, written by hand once (part of the
// import fingerprint, so a change here re-imports). Keyed by the Odoo configuration name and the shared unit name;
// items inside a unit by their rule path (lib/rules/history/rule-path.ts grammar, e.g.
// `price.title_variants[keyword=Gilded Gold]`, `price.packs[size=3,subtype=light_up]`, `occasions[occasion=Easter]`).
//
//   default_decision   decision of every product type and shared unit that has none of its own
//   groups             display group → configurations (an audited configuration in none is `ungrouped` + a warning;
//                      a configuration that is not audited is `not-audited` and listed in none)
//   not_sold           configuration → paths of `null` prices that mean "no such version" (default: `unknown`);
//                      a path segment `*` stands for every key or element at that level
//   decisions          product_types / shared → { path: decision } (dated decisions copied from Python comments)
//   odoo_column_notes  logical field → note (the end-of-line comments of config/odoo_columns.yaml)

import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { Decision } from '../decision-schema';
import { parseRuleYaml, RuleFileError } from '../load-rule-file';
import { issuePath, type RuleIssue } from '../rule-issue';
import { PRODUCT_TYPE_GROUPS } from '../standard/schemas-product-type';
import { SHARED_UNIT_NAMES } from '../standard/schemas-shared';
import { ANNOTATION_INVALID, importError } from './import-issues';
import { ANNOTATIONS_FILE } from './read-python-copies';

/** Groups an annotation may assign: `not-audited` and `ungrouped` follow from the data. */
export const ANNOTATED_GROUPS = PRODUCT_TYPE_GROUPS.filter((g) => g !== 'not-audited' && g !== 'ungrouped');

const Names = z.array(z.string().min(1));
const DecisionsByPath = z.record(z.string(), Decision);

export const Annotations = z.strictObject({
  default_decision: Decision,
  groups: z.partialRecord(z.enum(ANNOTATED_GROUPS), Names).optional(),
  not_sold: z.record(z.string().min(1), Names).optional(),
  decisions: z
    .strictObject({
      product_types: z.record(z.string().min(1), DecisionsByPath).optional(),
      shared: z.partialRecord(z.enum(SHARED_UNIT_NAMES), DecisionsByPath).optional(),
    })
    .optional(),
  odoo_column_notes: z.record(z.string().min(1), z.string().min(1)).optional(),
});

export type Annotations = z.output<typeof Annotations>;

const invalid = (where: string, message: string): RuleIssue => importError(ANNOTATION_INVALID, ANNOTATIONS_FILE, where, message);

export function readAnnotations(root: string): { annotations: Annotations } | { issues: RuleIssue[] } {
  let raw: unknown;
  try {
    raw = parseRuleYaml(fs.readFileSync(path.join(root, ANNOTATIONS_FILE), 'utf8'), path.join(root, ANNOTATIONS_FILE));
  } catch (err) {
    const problems = err instanceof RuleFileError ? err.problems : [`cannot read the file (${(err as NodeJS.ErrnoException).code ?? String(err)})`];
    return { issues: problems.map((p) => invalid('', p)) };
  }
  const res = Annotations.safeParse(raw);
  if (res.success) return { annotations: res.data };
  return { issues: res.error.issues.map((i) => invalid(issuePath(i.path), i.message)) };
}
