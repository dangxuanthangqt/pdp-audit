// Fixtures of the draft / apply / undo tests: an on-disk database holding the real rules (the seed set), the real
// catalog, and small changes of the real `lovepop-card` product type, so every test runs the real validators on the
// real rules (no stand-in model) and writes to a real SQLite file (a backup needs one).
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import type { RuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { useTempDb } from '../db/helpers/temp-db';
import { entryOf, partialFile, realCatalog, realFileJson, realFileText, realModel } from './rules-edit-fixtures';

export const CARD = 'product-types/lovepop-card';
export const WREATHS = 'product-types/wreaths';
/** The repo catalog, read once, handed to every service call so no test reads the YAML again. */
export const deps = { catalog: realCatalog() };

/** A migrated database file holding the real rules as the seed wrote them (rules version 1). */
export function seededDb(temp: ReturnType<typeof useTempDb>): DbHandle {
  const h = temp.open(path.join(temp.newDir(), 'pdp-audit.db'));
  applyRuleChangeSet(h, realModel(), { actor: 'app-startup', source: 'seed', reason: 'seed' });
  return h;
}

/** The product type unit as an on-screen edit, with `group` set. */
export function cardEdit(group: string): RuleChange {
  const card = entryOf(realFileJson(), CARD);
  card.value.group = group;
  return { kind: 'unit', unit: CARD, value: card.value };
}

/** The same edit as a partial rules file (an import). */
export function cardFile(group: string, fileName = 'rules.json'): RuleChange {
  const card = entryOf(realFileJson(), CARD);
  card.value.group = group;
  return { kind: 'file', text: partialFile([card]), fileName };
}

export const fullFile = (fileName = 'rules.json'): RuleChange => ({ kind: 'file', text: realFileText(), fileName });

/** The rules the database holds, as a model. */
export function storedModel(h: DbHandle): StandardRuleData {
  const snap = createDatabaseRuleSource(h).load();
  if (!snap.data) throw new Error('the database holds no complete rules');
  return structuredClone(snap.data) as StandardRuleData;
}

/** What `rules:export` would write now, header fixed: equal strings = equal rules. */
export const exportedText = (h: DbHandle): string =>
  writeRuleFile(storedModel(h), { scope: 'full', rulesVersion: 0, exportedAt: '2026-12-02T00:00:00' });

export const sets = (h: DbHandle) => h.sqlite.prepare('select id, actor, source, reason, source_ref from rule_change_sets order by id').all();
export const groupOf = (h: DbHandle, slug = 'lovepop-card'): string => (h.sqlite.prepare('select grp from rule_product_types where slug = ?').get(slug) as { grp: string }).grp;
export { realModel };
