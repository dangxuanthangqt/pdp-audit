// The seed of the rules (since the cutover, plan 261201-1055 phase 09): rules/rules-seed.json, the rules interchange
// file (lib/rules/rule-file/rule-file-format.ts, scope full) exported from the database at the cutover with
// `npm run rules:export`. It fills an EMPTY database (a new install, a test) and is the default rule source of the
// tests; it never overwrites a database that holds rules (a new machine restores the latest backup instead).
//   fingerprint  sha256 over the seed's bytes + IMPORTER_VERSION: a failure to seed is recorded once per fingerprint
//                (meta.rules_import_error), so a broken seed is not retried on every request, only after a new build.
// Reads the file only; every unit goes through readRuleFile (an older schema_version is upgraded with upgradePayload).

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { readRuleFile } from '../rule-file/read-rule-file';
import { WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { IMPORTER_VERSION } from './importer-version';

/** Project-relative path of the seed. */
export const RULES_SEED_FILE = 'rules/rules-seed.json';
/** The seed is not a full, valid rules file (read through readRuleFile). */
export const RULES_SEED_INVALID = 'RULES_SEED_INVALID';

export interface RulesSeed {
  /** The whole model, product types in slug order. */
  readonly data: StandardRuleData;
  /** sha256 of the seed's bytes (the change set's `source_ref`). */
  readonly sha256: string;
  /** sha256 + IMPORTER_VERSION: what a recorded failure is keyed on. */
  readonly fingerprint: string;
}

const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');
const seedPath = (root: string) => path.join(root, RULES_SEED_FILE);

/** The fingerprint of the seed as it is on disk (throws when it cannot be read). */
export function rulesSeedFingerprint(root: string = getProjectRoot()): string {
  return sha256(`seed ${sha256(fs.readFileSync(seedPath(root)))}\nimporter ${IMPORTER_VERSION}\n`);
}

/** The seed as a model, or its issues (an unreadable file throws: the caller decides whether it is transient). */
export function readRulesSeed(root: string = getProjectRoot()): RulesSeed | { issues: RuleIssue[] } {
  const bytes = fs.readFileSync(seedPath(root));
  const read = readRuleFile(bytes.toString('utf8'));
  if (read.data && read.scope === 'full' && read.issues.length === 0) {
    return { data: read.data, sha256: sha256(bytes), fingerprint: rulesSeedFingerprint(root) };
  }
  const notFull: RuleIssue = { severity: 'error', code: RULES_SEED_INVALID, unit: WHOLE_RULES_UNIT, path: '', message: `${RULES_SEED_FILE} is not a full rules file` };
  return { issues: read.issues.length ? read.issues : [notFull] };
}
