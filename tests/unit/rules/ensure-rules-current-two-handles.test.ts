// The web app and the worker each have their own connection to one database file (WAL) and both bring the rules up to
// date at start (phase 06). Whatever the order, the Python copies end up as exactly ONE python-sync change set: the
// one that writes second finds the same rules (no change, no change set) or the fingerprint already current.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { importIntoDatabase } from '@/lib/rules/import/import-into-database';
import { rulesImportInputs } from '@/lib/rules/import/rules-import-fingerprint';
import { readImportFingerprint } from '@/lib/rules/import/rules-import-status';
import { scalar } from '../../helpers/memory-db';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-two-handles-'));
const open: DbHandle[] = [];
afterEach(() => open.splice(0).forEach(closeHandle));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const pair = (name: string): [DbHandle, DbHandle] => {
  const file = path.join(dir, name);
  const a = openDatabase(file);
  const b = openDatabase(file);
  open.push(a, b);
  return [a, b];
};
const syncs = (h: DbHandle) => scalar(h, "SELECT count(*) FROM rule_change_sets WHERE source = 'python-sync'");

describe('two connections import the Python copies', () => {
  it('one after the other: imported, then current', () => {
    const [a, b] = pair('in-turn.db');
    expect(ensureRulesCurrent(a)).toMatchObject({ status: 'imported', changes: 80 });
    expect(ensureRulesCurrent(b)).toEqual({ status: 'current' });
    expect([syncs(a), syncs(b), scalar(b, 'SELECT count(*) FROM rule_product_types')]).toEqual([1, 1, 72]);
  });

  it('interleaved: B decided to import before A wrote, B writes after A → still one change set', () => {
    const [a, b] = pair('interleaved.db');
    expect(readImportFingerprint(b)).toBeNull(); // B sees no import yet and goes on to import
    const inputs = rulesImportInputs(process.cwd());
    expect(ensureRulesCurrent(a)).toMatchObject({ status: 'imported', changeSetId: 1 });
    const late = importIntoDatabase(b, { projectRoot: process.cwd(), inputs, actor: 'app-startup', reason: 'late writer' });
    expect(late).toMatchObject({ ok: true, changeSetId: null, changes: [] });
    expect([syncs(a), readImportFingerprint(a)]).toEqual([1, inputs.fingerprint]);
  });
});
