// Where the standard rule model comes from: the app database at run time (database-rule-source.ts), an in-memory
// model for tests and the equivalence gate (model-rule-source.ts). Synchronous (better-sqlite3 is). The catalog (rule
// definitions kept in the repo, phase 01) is joined later by `loadAllRules` (phase 06), never by a source.

import type { ChangedRulePath } from '../history/decisions-changed-since-cutover';
import type { RuleIssue } from '../rule-issue';
import type { ProductType } from '../standard/schemas-product-type';
import type { SharedParams } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';

/** Unit key → where it is stored, e.g. `rule_shared "seasons"`; shown next to an issue, never part of it. */
export type RuleOrigins = Readonly<Record<string, string>>;

/** The units that parsed, even when others did not: a job needing one unit can still use it (phase 06). */
export interface ParsedRuleUnits {
  readonly productTypes: readonly ProductType[];
  readonly shared: Readonly<Partial<SharedParams>>;
}

/** One consistent reading of the rules. Deep-frozen. */
export interface RuleSourceSnapshot {
  /** Every unit parsed and current: the whole model, product types in slug order (code units). null otherwise. */
  readonly data: StandardRuleData | null;
  readonly units: ParsedRuleUnits;
  /** Version of THIS reading (read in the same transaction as the data): the cache key with the source id. */
  readonly version: string;
  /** Blocking problems carry the unit and the field (`RULES_EMPTY` names the unit `rules`). */
  readonly issues: readonly RuleIssue[];
  readonly origins: RuleOrigins;
  /** Paths changed in the app since the cutover (database source; none for a model): RULE_WITHOUT_DECISION there is a warning. */
  readonly appChangesSinceCutover?: readonly ChangedRulePath[];
}

export interface RuleSource {
  readonly kind: 'database' | 'model';
  /** Identifies the source for a cache key (`database:<file>`, `model:<n>`). */
  readonly id: string;
  /** Cheap current version, without reading the rules; equals `load().version` while nothing changes. */
  signature(): string;
  load(): RuleSourceSnapshot;
}
