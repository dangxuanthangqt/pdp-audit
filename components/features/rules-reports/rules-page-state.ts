// The state of the rules a Rules page shows, as data (plan 261201-1055 phase 07): the UI picks the banner and its
// sentence by `state` and `messageCode` (the Vietnamese sentences were fixed in phase 04 and live in the UI's
// messages), and shows `technical` under it, ready to copy. `stale` still has every rule of the last good reading.
//
//   empty    no rules at all (RULES_EMPTY)                               messageCode RULES_EMPTY
//   stale    the last import failed, the older rules are shown            messageCode RULES_STALE
//   invalid  a blocking issue stops the checks (rules of a newer app:     messageCode RULE_SCHEMA_TOO_NEW, else null)
//   ok       nothing blocks

import type { LoadRulesResult } from '@/lib/rules/load-all-rules';
import { RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE } from '@/lib/rules/rule-issue';
import { technicalLine } from './rule-issue-view';

export type RulesPageState = 'ok' | 'invalid' | 'stale' | 'empty';
export type RulesMessageCode = typeof RULES_STALE | typeof RULES_EMPTY | typeof RULE_SCHEMA_TOO_NEW;

export interface RulesStateView {
  state: RulesPageState;
  /** Which fixed sentence the UI shows (null: none, or the generic "invalid" banner). */
  messageCode: RulesMessageCode | null;
  /** English lines for the developer, one per blocking issue (an import block gives its technical line). */
  technical: string[];
  /** Rules version of this reading. */
  version: string;
}

export function rulesStateOf(loaded: Pick<LoadRulesResult, 'ok' | 'errors' | 'issues' | 'version'>): RulesStateView {
  const has = (code: string) => loaded.issues.some((i) => i.code === code && i.severity === 'error');
  const technical = loaded.errors.map(technicalLine);
  const base = { technical, version: loaded.version };
  if (has(RULES_EMPTY)) return { state: 'empty', messageCode: RULES_EMPTY, ...base };
  if (has(RULES_STALE)) return { state: 'stale', messageCode: RULES_STALE, ...base };
  if (!loaded.ok) return { state: 'invalid', messageCode: has(RULE_SCHEMA_TOO_NEW) ? RULE_SCHEMA_TOO_NEW : null, ...base };
  return { state: 'ok', messageCode: null, ...base };
}
