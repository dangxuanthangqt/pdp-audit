// `npm run rules:sync`: Python → the 9 copies (CRLF → LF, pinned hashes updated) → importer → one python-sync change
// set; idempotent ("No rule changes", no history row); each Python edit lands as exactly the leaf it changed; the
// importer refusing → exit 1 and the database untouched; a change made in the app is overwritten only with
// --overwrite-app-changes; no Python folder → exit 2. In process on throw-away folders (the real CLIs:
// rules-cli-real-process.test.ts).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { rulesImportInputs } from '@/lib/rules/import/rules-import-fingerprint';
import { COPIED_HASHES_FILE } from '@/scripts/rules-sync/copy-python-rule-files';
import { syncRulesFromPython } from '@/scripts/rules-sync/sync-rules-from-python';
import { changeRows, count, rulesVersion, ruleTablesDump, useRulesDb } from './rule-tables-test-db';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

describe('syncRulesFromPython (in process)', () => {
  const open = useRulesDb();
  const temp = useTempRulesProject();
  const setup = () => {
    const h = open();
    const root = temp.project();
    const py = temp.python();
    const sync = (overwriteAppChanges?: boolean) => syncRulesFromPython({ projectRoot: root, pythonRoot: py, openHandle: () => h, actor: 'tester', overwriteAppChanges });
    return { h, root, py, sync, pyFile: (rel: string) => path.join(py, rel) };
  };
  const changesOfLastSync = (h: DbHandle) => changeRows(h, count(h, 'rule_change_sets')).map((c) => [c.unit, c.path]);

  it('first sync: one python-sync change set, 80 units; the second: "No rule changes", nothing written', () => {
    const { h, root, sync } = setup();
    expect(sync()).toEqual({ code: 0, lines: ['The 9 copies already match the Python files', 'Synced: 80 units, 80 changes (change set #1, rules version 1)'] });
    expect(h.sqlite.prepare('select actor, source, reason, source_ref from rule_change_sets').all()).toEqual([
      { actor: 'tester', source: 'python-sync', reason: 'Đồng bộ từ file gốc', source_ref: rulesImportInputs(root).sourceRef },
    ]);
    expect(sync()).toEqual({ code: 0, lines: ['The 9 copies already match the Python files', 'No rule changes'] });
    expect([count(h, 'rule_change_sets'), count(h, 'rule_changes'), rulesVersion(h)]).toEqual([1, 80, '1']);
  });

  it('a price edited in Python (CRLF file): the copy is rewritten in LF, its hash pinned, exactly one leaf change', () => {
    const { h, root, sync, pyFile } = setup();
    sync();
    const file = pyFile('data/rules/retail_prices.yaml');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Suncatcher Card:             { prices: { non_license: 15,', 'Suncatcher Card:             { prices: { non_license: 16,').replace(/\n/g, '\r\n'));
    expect(sync().lines).toEqual(['Copied from Python: rules/retail_prices.yaml', 'Synced: 1 units, 1 changes (change set #2, rules version 2)']);
    const copy = fs.readFileSync(path.join(root, 'rules/retail_prices.yaml'));
    expect(copy.includes('\r')).toBe(false);
    const pinned = JSON.parse(fs.readFileSync(path.join(root, COPIED_HASHES_FILE), 'utf8')) as { files: Record<string, string> };
    expect(pinned.files['rules/retail_prices.yaml']).toBe(createHash('sha256').update(copy).digest('hex'));
    expect(pinned.files['docs/business-rules/PROGRESS.md']).toMatch(/^[0-9a-f]{64}$/);
    expect(changeRows(h, 2).map((c) => [c.unit, c.path, c.old_json, c.new_json])).toEqual([['product-types/suncatcher-card', 'price.prices.non_license', '15', '16']]);
  });

  it('an Odoo column header, a season keyword, two occasions swapped: one change each, at the right path', () => {
    const { h, sync, pyFile } = setup();
    sync();
    editFile(pyFile('config/odoo_columns.yaml'), 'sku:                    default_code', 'sku:                    default_code_v2');
    sync();
    expect(changesOfLastSync(h)).toEqual([['shared/odoo-columns', 'columns[field=sku].header']]);
    editFile(pyFile('config/seasons.yaml'), 'stocking-stuffer, advent, ornament]', 'stocking-stuffer, advent, ornament, stocking]');
    sync();
    expect(changesOfLastSync(h)).toEqual([['shared/seasons', 'occasions[occasion=Christmas].keywords[=stocking]']]);
    const seasons = pyFile('config/seasons.yaml');
    const text = fs.readFileSync(seasons, 'utf8');
    const thanks = text.split('\n').find((l) => l.startsWith('  Thanksgiving:'))!;
    const hanukkah = text.split('\n').find((l) => l.startsWith('  Hanukkah:'))!;
    fs.writeFileSync(seasons, text.replace(`${thanks}\n${hanukkah}`, `${hanukkah}\n${thanks}`));
    sync();
    expect(changesOfLastSync(h)).toEqual([['shared/seasons', 'occasions']]);
  });

  it('the importer refuses (shape outside the survey): exit 1, the copies follow Python, the database does not', () => {
    const { h, root, sync, pyFile } = setup();
    sync();
    editFile(pyFile('data/rules/retail_prices.yaml'), 'Gift Card Holder:            { prices:', 'Gift Card Holder:            { method: mode, prices:');
    const out = sync();
    expect(out.code).toBe(1);
    expect(out.lines.slice(0, 2)).toEqual(['Copied from Python: rules/retail_prices.yaml', 'Import refused; the database was not changed:']);
    expect(out.lines[2]).toMatch(/^ERROR PYTHON_SHAPE_UNKNOWN product-types\/gift-card-holder › price: /);
    expect([count(h, 'rule_change_sets'), fs.readFileSync(path.join(root, 'rules/retail_prices.yaml'), 'utf8')]).toEqual([1, expect.stringContaining('{ method: mode, prices:')]);
  });

  it('a change made in the app (fake ui change set): refused naming --overwrite-app-changes; with it, one python-sync change set saying so', () => {
    const { h, sync, pyFile } = setup();
    sync();
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('2026-12-02T00:00:00', 'Vi', 'ui')").run();
    editFile(pyFile('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    const tables = ruleTablesDump(h);
    const refused = sync();
    expect([refused.code, refused.lines.at(-1)]).toEqual([1, expect.stringMatching(/^ERROR RULES_IMPORT_OVERWRITE_REFUSED rules: .*npm run rules:sync -- --overwrite-app-changes$/)]);
    expect(ruleTablesDump(h)).toEqual(tables);
    expect(sync(true)).toMatchObject({ code: 0, lines: expect.arrayContaining(['Synced: 1 units, 1 changes (change set #3, rules version 2)']) });
    expect(h.sqlite.prepare('select source, reason from rule_change_sets where id = 3').get()).toEqual({ source: 'python-sync', reason: 'Đồng bộ từ file gốc (ghi đè thay đổi trong app)' });
  });

  it('no Python folder: exit 2, the database is never opened', () => {
    const root = temp.project();
    let opened = false;
    const out = syncRulesFromPython({ projectRoot: root, pythonRoot: path.join(root, 'nowhere'), openHandle: () => ((opened = true), open()), actor: 't' });
    expect([out.code, out.lines[0], opened]).toEqual([2, `Python rule files not found (read-only source ${path.join(root, 'nowhere')}):`, false]);
  });
});
