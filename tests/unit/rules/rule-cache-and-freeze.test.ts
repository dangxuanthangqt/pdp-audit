import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { clearRuleFileCache, loadRuleFile, parseRuleYaml, validateRuleData } from '@/lib/rules/load-rule-file';
import { SettingsFile } from '@/lib/rules/schemas-config';
import { RetailPricesFile } from '@/lib/rules/schemas-price';
import { loadBundlePrices, loadRetailPricesFile } from '@/lib/rules/rule-sets';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-cache-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
beforeEach(() => clearRuleFileCache());
const file = (name: string) => path.join(dir, name);
const PINNED = new Date('2026-01-01T00:00:00.000Z'); // a whole-millisecond mtime survives utimes() exactly

describe('cached rule values are deep-frozen (Python copies; a caller must not corrupt the cache)', () => {
  it('throws on assignment to nested objects and arrays', () => {
    const retail = loadRetailPricesFile();
    const card = retail.configurations['Lovepop Card']!;
    expect(() => {
      (card as { single_item?: boolean }).single_item = true;
    }).toThrow(TypeError);
    expect(() => {
      (retail.title_edge_cases as unknown[]).push({});
    }).toThrow(TypeError);
    expect(Object.isFrozen(retail.configurations)).toBe(true);
  });

  it('makes int-keyed Maps read-only (set / delete / clear throw)', () => {
    const rule = Object.values(loadRetailPricesFile().configurations).find((c) => c.by_pack_size ?? c.fixed_by_pack_size)!;
    const map = (rule.by_pack_size ?? rule.fixed_by_pack_size)!;
    expect(map).toBeInstanceOf(Map);
    expect(() => map.set(99, {})).toThrow(TypeError);
    expect(() => map.delete([...map.keys()][0]!)).toThrow(TypeError);
    expect(() => map.clear()).toThrow(TypeError);
    expect(map.size).toBeGreaterThan(0);
    expect(() => {
      [...map.values()][0]!.non_license = 1;
    }).toThrow(TypeError);
  });

  it('returns the same frozen object on a cache hit and for every loader', () => {
    expect(loadBundlePrices()).toBe(loadBundlePrices());
    expect(Object.isFrozen(loadBundlePrices())).toBe(true);
  });

  it('validateRuleData itself does not freeze (only the cache does)', () => {
    const v = validateRuleData(parseRuleYaml('old_sku_max: 1\n', 'x.yaml'), SettingsFile, 'x.yaml');
    expect(Object.isFrozen(v)).toBe(false);
  });
});

describe('cache invalidation key: mtime + ctime + size + inode', () => {
  it('re-reads when the content changed but mtime and size were restored (ctime moves)', () => {
    const f = file('same-size.yaml');
    fs.writeFileSync(f, 'old_sku_max: 5000\n');
    fs.utimesSync(f, PINNED, PINNED);
    const before = fs.statSync(f);
    expect(loadRuleFile(f, SettingsFile)).toEqual({ old_sku_max: 5000 });
    fs.writeFileSync(f, 'old_sku_max: 6000\n'); // same byte length
    fs.utimesSync(f, PINNED, PINNED); // mtime back to the old value; ctime cannot be set
    const after = fs.statSync(f);
    expect(after.mtimeMs).toBe(before.mtimeMs);
    expect(after.size).toBe(before.size);
    expect(loadRuleFile(f, SettingsFile)).toEqual({ old_sku_max: 6000 });
  });

  it('re-reads when the file is replaced by another inode with the same mtime and size', () => {
    const f = file('swap.yaml');
    fs.writeFileSync(f, 'old_sku_max: 5000\n');
    fs.utimesSync(f, PINNED, PINNED);
    const before = fs.statSync(f);
    expect(loadRuleFile(f, SettingsFile)).toEqual({ old_sku_max: 5000 });
    const tmp = file('swap.yaml.new');
    fs.writeFileSync(tmp, 'old_sku_max: 7000\n');
    fs.utimesSync(tmp, PINNED, PINNED);
    expect(fs.statSync(tmp).mtimeMs).toBe(before.mtimeMs);
    fs.renameSync(tmp, f);
    expect(fs.statSync(f).ino).not.toBe(before.ino);
    expect(loadRuleFile(f, SettingsFile)).toEqual({ old_sku_max: 7000 });
  });

  it('serves the cached object while nothing changed', () => {
    const f = file('stable.yaml');
    fs.writeFileSync(f, 'old_sku_max: 5000\n');
    expect(loadRuleFile(f, SettingsFile)).toBe(loadRuleFile(f, SettingsFile));
  });
});

describe('int-keyed maps', () => {
  it('an empty `by_pack_size: {}` is an empty Map, like Python {}', () => {
    const f = file('empty-map.yaml');
    fs.writeFileSync(f, 'configurations:\n  X:\n    method: pack\n    by_pack_size: {}\n    manual_prices: { license: {} }\n');
    const x = loadRuleFile(f, RetailPricesFile).configurations.X!;
    expect(x.by_pack_size).toEqual(new Map());
    expect(x.manual_prices?.license).toEqual(new Map());
  });

  it('still rejects a string-keyed mapping where int keys are required', () => {
    const f = file('str-keys.yaml');
    fs.writeFileSync(f, 'configurations:\n  X:\n    by_pack_size: { five: { non_license: 1 } }\n');
    expect(() => loadRuleFile(f, RetailPricesFile)).toThrow(/by_pack_size/);
  });
});
