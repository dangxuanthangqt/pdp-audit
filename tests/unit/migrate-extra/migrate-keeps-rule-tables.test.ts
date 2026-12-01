// db:migrate-python copies the Python tables only (lib/migrate/migration-tables.ts): a target that already holds rules
// (imported at start since phase 06) keeps its rule tables, their history and the import status exactly, on a plain
// run and on a forced one; a new target gets no rules from the migration (the app imports them at its first start).
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { ruleTablesDump } from '../rules/rule-tables-test-db';
import { all } from '../../helpers/memory-db';
import { makePythonAuditDb } from './python-audit-db';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((c) => c()));

function setup() {
  const py = makePythonAuditDb();
  cleanups.push(py.cleanup);
  return { from: py.file, to: path.join(py.dir, 'app', 'pdp-audit.db') };
}

/** The rule tables, their history and the import status of the target. */
function rulesState(file: string): unknown[] {
  const h = openDatabase(file);
  try {
    return [...ruleTablesDump(h), all(h, "SELECT key, value FROM meta WHERE key LIKE 'rules_%' ORDER BY key")];
  } finally {
    closeHandle(h);
  }
}

describe('db:migrate-python and the rule tables', () => {
  it('a new target gets no rules from the migration', () => {
    const { from, to } = setup();
    migrateFromPython({ from, to, httpCache: false });
    const h = openDatabase(to);
    try {
      expect(all(h, 'SELECT (SELECT count(*) FROM rule_product_types) AS types, (SELECT count(*) FROM rule_change_sets) AS sets')).toEqual([{ types: 0, sets: 0 }]);
    } finally {
      closeHandle(h);
    }
  });

  it('a target holding rules keeps them and their history exactly, with and without --force', () => {
    const { from, to } = setup();
    migrateFromPython({ from, to, httpCache: false });
    const h = openDatabase(to);
    expect(ensureRulesCurrent(h, { at: '2026-12-01T10:00:00' })).toMatchObject({ status: 'imported', changes: 80 });
    closeHandle(h);
    const before = rulesState(to);
    expect((before[0] as unknown[]).length).toBe(72);
    migrateFromPython({ from, to, httpCache: false });
    expect(rulesState(to)).toEqual(before);
    migrateFromPython({ from, to, httpCache: false, force: true });
    expect(rulesState(to)).toEqual(before);
  });
});
