// Write the seed (rules-seed.ts) into EMPTY rule tables as ONE `seed` change set (ensureRulesSeeded). In order, nothing
// written unless every step passes: the seed reads as a full rules file; the pre-write validation
// (validate-before-write.ts) finds no blocking issue; then one BEGIN IMMEDIATE transaction checks again that the tables
// are still empty (another process may have seeded meanwhile: then nothing is written) and writes the change set +
// `meta.rules_import_fingerprint`, clearing a recorded failure. The caller runs upgradeStoredRules first.

import { count } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleProductTypes, ruleShared } from '@/lib/db/schema/rules';
import { applyRuleChangeSet, RuleChangeSetRefused, type RuleChangeSetResult } from '../history/apply-rule-change-set';
import { SEED_REASON } from '../rule-provenance-phrases';
import type { RuleIssue } from '../rule-issue';
import { readRulesSeed } from './rules-seed';
import { deleteMeta, RULES_IMPORT_ERROR_META_KEY, RULES_IMPORT_FINGERPRINT_META_KEY, writeMeta } from './rules-import-status';
import { blockingIssuesBeforeWrite } from './validate-before-write';

type Handle = Pick<DbHandle, 'db' | 'sqlite'>;

/** `changeSetId: null`: the tables were filled by someone else in the meantime (nothing written). */
export type SeedIntoDatabaseResult = ({ ok: true } & RuleChangeSetResult) | { ok: false; issues: RuleIssue[] };

/** Rules present in either rule table. */
export function hasRules(h: Pick<DbHandle, 'db'>): boolean {
  const n = (t: typeof ruleShared | typeof ruleProductTypes) => h.db.select({ n: count() }).from(t).get()?.n ?? 0;
  return n(ruleShared) + n(ruleProductTypes) > 0;
}

export interface SeedIntoDatabaseOptions {
  projectRoot: string;
  actor: string;
  /** Timestamp of the change set (default now). */
  at?: string;
}

export function seedIntoDatabase(h: Handle, opts: SeedIntoDatabaseOptions): SeedIntoDatabaseResult {
  const seed = readRulesSeed(opts.projectRoot);
  if ('issues' in seed) return { ok: false, issues: seed.issues };
  const blocking = blockingIssuesBeforeWrite(seed.data);
  if (blocking.length) return { ok: false, issues: blocking };
  const write = h.sqlite.transaction((): RuleChangeSetResult => {
    if (hasRules(h)) return { changeSetId: null, changes: [], rulesVersion: 0 };
    const res = applyRuleChangeSet(h, seed.data, { actor: opts.actor, source: 'seed', reason: SEED_REASON, sourceRef: seed.sha256, at: opts.at });
    writeMeta(h, RULES_IMPORT_FINGERPRINT_META_KEY, seed.fingerprint);
    deleteMeta(h, RULES_IMPORT_ERROR_META_KEY);
    return res;
  });
  try {
    return { ok: true, ...write.immediate() };
  } catch (err) {
    if (err instanceof RuleChangeSetRefused) return { ok: false, issues: [...err.issues] };
    throw err;
  }
}
