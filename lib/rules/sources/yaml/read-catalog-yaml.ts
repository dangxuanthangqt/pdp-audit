// Reads the rule catalog: every `*.yaml` file of `rules/catalog/` (a list of rules each) into `CatalogRule[]`. The
// catalog is the developers' definition and lives in the repo; this is its only reader (phase 06 joins it with the
// rules from the database). A problem never throws: it comes back as a `RuleIssue` next to the rules that did load, so
// one bad rule does not hide the rest. The cross-rule checks are `validateCatalog`, not done here.

import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { parseRuleYaml, RuleFileError } from '../../load-rule-file';
import { CATALOG_AREAS, CatalogRule } from '../../catalog/catalog-schema';
import { catalogFileUnit, WHOLE_CATALOG_UNIT } from '../../catalog/catalog-units';
import { CATALOG_FILE_INVALID, catalogUnitKey, ruleIssuesFromZod, type RuleIssue } from '../../rule-issue';

export interface CatalogReadResult {
  /** Sorted by area (`CATALOG_AREAS` order), then `order`, then code. */
  readonly rules: CatalogRule[];
  readonly issues: RuleIssue[];
}

export const defaultCatalogDir = (): string => path.join(getProjectRoot(), 'rules', 'catalog');

const fileIssue = (unit: string, message: string, at = ''): RuleIssue => ({ severity: 'error', code: CATALOG_FILE_INVALID, unit, path: at, message });

/** The code of a raw entry when it has a readable one. */
const idOf = (raw: unknown): string | null => {
  const id = raw !== null && typeof raw === 'object' ? (raw as { id?: unknown }).id : undefined;
  return typeof id === 'string' && id ? id : null;
};

function readFile(dir: string, name: string, out: CatalogReadResult): void {
  const unit = catalogFileUnit(name);
  let doc: unknown;
  try {
    doc = parseRuleYaml(fs.readFileSync(path.join(dir, name), 'utf8'), path.join(dir, name));
  } catch (err) {
    const lines = err instanceof RuleFileError ? err.problems : [(err as Error).message];
    out.issues.push(fileIssue(unit, lines.join('; ')));
    return;
  }
  if (!Array.isArray(doc)) {
    out.issues.push(fileIssue(unit, 'the file must be a list of rules'));
    return;
  }
  doc.forEach((raw: unknown, i) => {
    const res = CatalogRule.safeParse(raw);
    if (res.success) return void out.rules.push(res.data);
    const id = idOf(raw);
    const at = id ? { unit: catalogUnitKey(id) } : { unit, pathPrefix: `[${i}]` };
    out.issues.push(...ruleIssuesFromZod(res.error, at));
  });
}

const byArea = (a: CatalogRule, b: CatalogRule): number =>
  CATALOG_AREAS.indexOf(a.area) - CATALOG_AREAS.indexOf(b.area) || a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function readCatalogYaml(dir: string = defaultCatalogDir()): CatalogReadResult {
  const out: CatalogReadResult = { rules: [], issues: [] };
  let names: string[];
  try {
    names = fs.readdirSync(/* turbopackIgnore: true */ dir).sort();
  } catch (err) {
    out.issues.push(fileIssue(WHOLE_CATALOG_UNIT, `cannot read the catalog folder (${(err as NodeJS.ErrnoException).code ?? err})`));
    return out;
  }
  for (const name of names) {
    if (name.endsWith('.yml')) out.issues.push(fileIssue(catalogFileUnit(name), 'catalog files use the .yaml extension; this one is not read'));
    else if (name.endsWith('.yaml')) readFile(dir, name, out);
  }
  out.rules.sort(byArea);
  return out;
}
