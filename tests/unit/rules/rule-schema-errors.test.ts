import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { clearRuleFileCache, loadRuleFile, parseRuleYaml, RuleFileError, validateRuleData } from '@/lib/rules/load-rule-file';
import { SettingsFile, SeasonsFile } from '@/lib/rules/schemas-config';
import { RecipientAliasesFile } from '@/lib/rules/schemas-naming';
import { RetailPricesFile } from '@/lib/rules/schemas-price';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const write = (name: string, text: string) => {
  const f = path.join(dir, name);
  fs.writeFileSync(f, text, 'utf8');
  return f;
};

describe('rule file validation errors name the file and the key path', () => {
  it('rejects a wrong value type', () => {
    const f = write('retail.yaml', 'configurations:\n  Lovepop Card:\n    prices: { non_license: 13, license: "x" }\n');
    expect(() => loadRuleFile(f, RetailPricesFile)).toThrow(RuleFileError);
    expect(() => loadRuleFile(f, RetailPricesFile)).toThrow(/retail\.yaml: configurations\["Lovepop Card"\]\.prices\.license: /);
  });

  it('rejects a misspelt key instead of treating the price as missing', () => {
    const f = write('typo.yaml', 'configurations:\n  Lovepop Card:\n    prices: { non_lisence: 13 }\n');
    expect(() => loadRuleFile(f, RetailPricesFile)).toThrow(/non_lisence/);
  });

  it('lists every problem', () => {
    try {
      validateRuleData({ old_sku_max: 'x', wreath_new_min: 1.5 }, SettingsFile, 'config/settings.yaml');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(RuleFileError);
      expect((e as RuleFileError).problems.map((p) => p.split(':')[0])).toEqual(['old_sku_max', 'wreath_new_min']);
    }
  });

  it('wraps a read failure after a successful stat in RuleFileError naming the file (a directory, an unreadable file)', () => {
    const asDir = path.join(dir, 'is-a-directory.yaml');
    fs.mkdirSync(asDir);
    expect(() => loadRuleFile(asDir, RetailPricesFile)).toThrow(RuleFileError);
    expect(() => loadRuleFile(asDir, RetailPricesFile)).toThrow(/is-a-directory\.yaml: cannot read file \(EISDIR\)/);

    if (process.platform === 'win32' || process.getuid?.() === 0) return; // chmod 000 does not block root / Windows
    const locked = write('locked.yaml', 'configurations: {}\n');
    fs.chmodSync(locked, 0o000);
    try {
      expect(() => loadRuleFile(locked, RetailPricesFile)).toThrow(/locked\.yaml: cannot read file \(EACCES\)/);
    } finally {
      fs.chmodSync(locked, 0o600);
    }
  });

  it('reports YAML syntax errors and duplicate keys with the file name', () => {
    expect(() => parseRuleYaml('a: [1, 2\n', 'rules/bad.yaml')).toThrow(/rules\/bad\.yaml: /);
    expect(() => parseRuleYaml('a: 1\na: 2\n', 'rules/dup.yaml')).toThrow(RuleFileError);
  });

  it('rejects a mapping that mixes int and str keys', () => {
    expect(() => parseRuleYaml('by_pack_size:\n  5: x\n  five: y\n', 'rules/mixed.yaml')).toThrow(/by_pack_size: mapping keys/);
  });

  it('reports a missing file', () => {
    expect(() => loadRuleFile(path.join(dir, 'nope.yaml'), SettingsFile)).toThrow(/nope\.yaml: cannot read file \(ENOENT\)/);
  });

  it('parses YAML 1.2 like ruamel: yes/no stay strings, null document → schema default', () => {
    expect(parseRuleYaml('a: yes\nb: no\nc: on\nd: 010\n', 'x.yaml')).toEqual({ a: 'yes', b: 'no', c: 'on', d: 10 });
    expect(validateRuleData(parseRuleYaml('', 'empty.yaml'), RecipientAliasesFile, 'empty.yaml')).toEqual({});
  });

  it('re-reads a file when it changes (cache by mtime + size)', () => {
    clearRuleFileCache();
    const f = write('settings.yaml', 'old_sku_max: 5000\n');
    const first = loadRuleFile(f, SettingsFile);
    expect(loadRuleFile(f, SettingsFile)).toBe(first);
    fs.writeFileSync(f, 'old_sku_max: 6000\nwreath_new_min: 5000\n');
    fs.utimesSync(f, new Date(), new Date(Date.now() + 5000));
    expect(loadRuleFile(f, SettingsFile)).toEqual({ old_sku_max: 6000, wreath_new_min: 5000 });
  });

  it('validates seasons occasions structurally (range is a pair)', () => {
    const bad = { occasions: { Kwanzaa: { range: ['12-26'] } } };
    expect(() => validateRuleData(bad, SeasonsFile, 'config/seasons.yaml')).toThrow(/occasions\.Kwanzaa\.range/);
  });
});
