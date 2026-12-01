// /rules/shared ("shared configuration"): the 8 shared units in their fixed order (plan 261201-1055 phase 07; UI phase
// 10 renders them). Each unit has its anchor `shared-<unit>`; each of its keys (every key of the unit's schema, set or
// not, so a catalog param always has its target) has the anchor `shared-<unit>--<key>` and a label KEY
// `shared.<unit>.<key>`. Lists keep their stored order; decisions sit next to their value; issues are placed on the
// cell of their unit + path; the latest 5 changes of the unit and its filtered history link come along.

import type { Decision } from '@/lib/rules/decision-schema';
import { sharedUnitKeys } from '@/lib/rules/catalog/catalog-params';
import { sharedUnitKey } from '@/lib/rules/rule-issue';
import { SHARED_UNIT_NAMES, type SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import type { RecentUnitChange } from '@/lib/views/rule-history-read-model';
import { countIssues, issuePlacer, type IssueCounts, type IssueView } from './rule-issue-view';
import { historyHref, sharedKeyAnchor, sharedUnitAnchor } from './rule-links';
import type { RuleModelInput } from './rule-standard-view-model';
import { issuesByUnit } from './rule-standard-view-model';
import { valueView, type SharedValueView } from './shared-value-view';

export interface SharedFieldView {
  key: string;
  anchorId: string;
  /** `shared.<unit>.<key>`. */
  labelKey: string;
  /** Rule path of the key inside the unit. */
  path: string;
  value: SharedValueView;
  /** Issues about the key itself (its items and rows carry their own). */
  issues: IssueView[];
}

export interface SharedUnitView {
  name: SharedUnitName;
  /** `shared/<name>`. */
  unit: string;
  anchorId: string;
  /** `shared.<name>`. */
  labelKey: string;
  /** false: the unit did not load (its issues say why); `fields` then show every key as absent. */
  loaded: boolean;
  decision: Decision | null;
  fields: SharedFieldView[];
  /** Issues of the unit no cell took. */
  issues: IssueView[];
  issueCounts: IssueCounts;
  recentChanges: readonly RecentUnitChange[];
  historyHref: string;
}

export interface SharedUnitsView {
  units: SharedUnitView[];
}

export function sharedUnitsView({ loaded, recent }: RuleModelInput): SharedUnitsView {
  const byUnit = issuesByUnit(loaded.issues);
  const units = SHARED_UNIT_NAMES.map((name): SharedUnitView => {
    const unit = sharedUnitKey(name);
    const value = loaded.model.units.shared[name] as Record<string, unknown> | undefined;
    const unitIssues = byUnit.get(unit) ?? [];
    const place = issuePlacer(unitIssues);
    const ctx = { root: value, labelPrefix: `shared.${name}`, place };
    const fields = sharedUnitKeys(name).map((key): SharedFieldView => {
      const view = valueView(ctx, [key], value?.[key]);
      return { key, anchorId: sharedKeyAnchor(name, key), labelKey: `shared.${name}.${key}`, path: key, value: view, issues: place.take(key) };
    });
    return {
      name, unit, anchorId: sharedUnitAnchor(name), labelKey: `shared.${name}`, loaded: value !== undefined,
      decision: (value?.decision as Decision | undefined) ?? null, fields, issues: place.rest(), issueCounts: countIssues(unitIssues),
      recentChanges: recent.get(unit) ?? [], historyHref: historyHref(unit),
    };
  });
  return { units };
}
