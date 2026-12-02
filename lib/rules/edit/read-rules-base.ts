// The rules as they are now, as the base of a change: the stored units (an older shape upgraded in memory) with the
// repo catalog, and the `rules_version` read in the same transaction. Not complete or not readable → RULES_UNREADABLE
// (nothing can be compared with rules that cannot be read).

import type { DbHandle } from '@/lib/db/client';
import type { CatalogRule } from '../catalog/catalog-schema';
import type { RuleSchemaContext } from '../history/rule-rows-mapping';
import { formatIssue } from '../rule-issue';
import { createDatabaseRuleSource } from '../sources/database-rule-source';
import { readCatalogYaml } from '../sources/yaml/read-catalog-yaml';
import type { StandardRuleSet } from '../standard/validate-standard-rules';
import { RuleDraftError } from './rule-draft-errors';

/** What the services take besides the database (tests hand in their own). */
export interface EditDeps {
  /** The rule catalog (default: the repo's `rules/catalog`). */
  readonly catalog?: readonly CatalogRule[];
  readonly schema?: RuleSchemaContext;
}

export interface RulesBase {
  readonly set: StandardRuleSet;
  readonly version: number;
}

export function loadRulesBase(h: Pick<DbHandle, 'db' | 'sqlite' | 'file'>, deps: EditDeps = {}): RulesBase {
  const snap = createDatabaseRuleSource(h, deps.schema).load();
  if (!snap.data) {
    const errors = snap.issues.filter((i) => i.severity === 'error');
    throw new RuleDraftError('RULES_UNREADABLE', `the stored rules cannot be read:\n${errors.map(formatIssue).join('\n')}`, { issues: errors });
  }
  return { set: { catalog: deps.catalog ?? readCatalogYaml().rules, data: snap.data }, version: Number(snap.version) };
}
