// Guards on uploaded rules, run before anything else reads them (a file or the values of an edit on screen):
//   __proto__   JSON.parse keeps it as an own key; a strict object refuses it, but a map (`z.record`: pattern_sets,
//               variants, by_variant_keyword) silently DROPS it, so a file would import other rules than it says
//   depth       nesting deeper than MAX_RULE_DEPTH (a real rule file needs about 8): refused, so no later recursive
//               reader (Zod, JSON.stringify, structuredClone) can overflow the stack. The walk itself is iterative
//               (an explicit stack; a path is built only when a bad key or level is found).
//   repeats     one unit twice in one screen change (a file's repeats are readRuleFile's)
// Each issue names the unit and the field; its English message picks its sentence (GUARD_SENTENCES).

import { RULE_FILE_INVALID } from '../rule-file/rule-file-format';
import { issuePath, UNIT_SCHEMA_INVALID, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';

export const MAX_RULE_DEPTH = 64;
const FORBIDDEN_KEY = '__proto__';

/** Sentence id (`ruleIssues.guard.<id>`) → the English message of the issue. */
export const GUARD_SENTENCES = {
  forbiddenKey: `the key "${FORBIDDEN_KEY}" is not allowed`,
  tooDeep: `nested too deeply (more than ${MAX_RULE_DEPTH} levels)`,
  listedTwice: 'listed twice in the change',
} as const;

const BY_MESSAGE: ReadonlyMap<string, string> = new Map(Object.entries(GUARD_SENTENCES).map(([id, m]) => [m, id]));
/** The guard sentence id of an issue message, if it is one of these guards'. */
export const guardSentenceOf = (message: string): string | undefined => BY_MESSAGE.get(message);

interface Frame {
  readonly value: unknown;
  readonly key: PropertyKey | null;
  readonly parent: Frame | null;
  readonly depth: number;
}

interface Found {
  readonly path: PropertyKey[];
  readonly message: string;
}

function pathOf(frame: Frame): PropertyKey[] {
  const out: PropertyKey[] = [];
  for (let f: Frame | null = frame; f && f.key !== null; f = f.parent) out.push(f.key);
  return out.reverse();
}

/** `__proto__` keys in document order; a value too deep stops the walk and is the only finding. */
function scan(root: unknown): Found[] {
  const found: Found[] = [];
  const stack: Frame[] = [{ value: root, key: null, parent: null, depth: 0 }];
  while (stack.length) {
    const frame = stack.pop()!;
    const { value } = frame;
    if (value === null || typeof value !== 'object') continue;
    if (frame.depth >= MAX_RULE_DEPTH) return [{ path: pathOf(frame), message: GUARD_SENTENCES.tooDeep }];
    const children: Frame[] = [];
    const child = (v: unknown, key: PropertyKey): Frame => ({ value: v, key, parent: frame, depth: frame.depth + 1 });
    if (Array.isArray(value)) value.forEach((v, i) => children.push(child(v, i)));
    else {
      for (const key of Object.keys(value)) {
        if (key === FORBIDDEN_KEY) found.push({ path: [...pathOf(frame), key], message: GUARD_SENTENCES.forbiddenKey });
        else children.push(child((value as Record<string, unknown>)[key], key));
      }
    }
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  return found;
}

const issue = (code: string, unit: string, path: readonly PropertyKey[], message: string): RuleIssue => ({ severity: 'error', code, unit, path: issuePath(path), message });

/** Issues of one unit value (an edit on screen). */
export const forbiddenKeysInUnit = (unit: string, value: unknown): RuleIssue[] => scan(value).map((f) => issue(UNIT_SCHEMA_INVALID, unit, f.path, f.message));

/**
 * Issues of a parsed rules file. Inside `units[i].value` they name that unit (a `__proto__` key as a schema problem,
 * too deep as a file problem); anywhere else the file itself.
 */
export function forbiddenKeysInFile(json: unknown): RuleIssue[] {
  const units = json !== null && typeof json === 'object' ? (json as { units?: unknown }).units : undefined;
  const unitAt = (i: PropertyKey | undefined): unknown => (Array.isArray(units) && typeof i === 'number' ? (units[i] as { unit?: unknown } | null)?.unit : undefined);
  return scan(json).map((f) => {
    const unit = f.path[0] === 'units' && f.path[2] === 'value' ? unitAt(f.path[1]) : undefined;
    if (typeof unit !== 'string') return issue(RULE_FILE_INVALID, WHOLE_RULES_UNIT, f.path, f.message);
    return issue(f.message === GUARD_SENTENCES.tooDeep ? RULE_FILE_INVALID : UNIT_SCHEMA_INVALID, unit, f.path.slice(3), f.message);
  });
}

/** One issue per unit given more than once in one screen change. */
export function repeatedUnits(units: readonly { readonly unit: string }[]): RuleIssue[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { unit } of units) (seen.has(unit) ? repeated : seen).add(unit);
  return [...repeated].map((unit) => issue(UNIT_SCHEMA_INVALID, unit, [], GUARD_SENTENCES.listedTwice));
}
