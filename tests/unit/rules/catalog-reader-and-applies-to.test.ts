import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { catalogFileUnit, WHOLE_CATALOG_UNIT } from '@/lib/rules/catalog/catalog-units';
import { ruleAppliesTo } from '@/lib/rules/catalog/rule-applies-to';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import { formatIssue } from '@/lib/rules/rule-issue';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { standardModelFromLegacyFiles } from './standard-model-from-legacy-files';

const entry = (id: string, area: string, order: number, extra = '') => `- id: ${id}
  title: Test rule
  area: ${area}
  check_items: [odoo_retail]
  order: ${order}
  purpose: Mô tả ngắn.
  params: []
  outcomes:
    - { status: PASS, when: "Giá bằng nhau" }
  code: lib/checks/price/odoo-cross.ts#retailCheck
  decision: { decided_by: Python tool, source: "Port 1:1 từ Python" }
  status: active
${extra}`;

const dirs: string[] = [];
const folder = (files: Record<string, string>): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-'));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
};
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('readCatalogYaml', () => {
  it('reads every .yaml file, ignores other files, sorts by area then order', () => {
    const dir = folder({
      'b.yaml': entry('PRICE-B', 'price', 20) + entry('PRICE-A', 'price', 10),
      'a.yaml': entry('PRE-A', 'pre-check', 99),
      'notes.md': 'not a catalog file',
    });
    const res = readCatalogYaml(dir);
    expect(res.issues).toEqual([]);
    expect(res.rules.map((r) => r.id)).toEqual(['PRE-A', 'PRICE-A', 'PRICE-B']);
  });

  it('a rule that fails its schema is reported at its own unit and path, the others still load', () => {
    const bad = entry('PRICE-BAD', 'price', 20).replace('check_items: [odoo_retail]', 'check_items: [nope]');
    const res = readCatalogYaml(folder({ 'price.yaml': entry('PRICE-OK', 'price', 10) + bad }));
    expect(res.rules.map((r) => r.id)).toEqual(['PRICE-OK']);
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]).toMatchObject({ severity: 'error', code: 'UNIT_SCHEMA_INVALID', unit: 'catalog/PRICE-BAD', path: 'check_items[0]' });
  });

  it('an entry with no readable code is named by its file and position', () => {
    const res = readCatalogYaml(folder({ 'price.yaml': entry('PRICE-OK', 'price', 10) + '- just a string\n' }));
    expect(res.issues.map((i) => [i.unit, i.path])).toEqual([[catalogFileUnit('price.yaml'), '[1]']]);
    expect(catalogFileUnit('price.yaml')).toBe('catalog-file/price.yaml'); // never a `catalog/<ID>` look-alike
  });

  it('a YAML syntax error, a file that is not a list, an empty file and a missing folder are CATALOG_FILE_INVALID', () => {
    const res = readCatalogYaml(folder({ 'syntax.yaml': 'id: [unclosed', 'map.yaml': 'id: PRICE-X\n', 'empty.yaml': '' }));
    expect(res.rules).toEqual([]);
    expect(res.issues.map((i) => `${i.code}@${i.unit}`).sort()).toEqual([
      'CATALOG_FILE_INVALID@catalog-file/empty.yaml', 'CATALOG_FILE_INVALID@catalog-file/map.yaml', 'CATALOG_FILE_INVALID@catalog-file/syntax.yaml',
    ]);
    const gone = readCatalogYaml(path.join(os.tmpdir(), 'catalog-does-not-exist'));
    expect(gone.issues.map((i) => `${i.code}@${i.unit}`)).toEqual([`CATALOG_FILE_INVALID@${WHOLE_CATALOG_UNIT}`]);
  });

  it('a `.yml` file is reported, not silently ignored', () => {
    const res = readCatalogYaml(folder({ 'price.yml': entry('PRICE-OK', 'price', 10) }));
    expect(res.rules).toEqual([]);
    expect(res.issues).toMatchObject([{ code: 'CATALOG_FILE_INVALID', unit: 'catalog-file/price.yml' }]);
    expect(res.issues[0]!.message).toMatch(/\.yaml/);
  });

  it('YAML 1.2: a date stays text and `NO` is not a boolean', () => {
    const text = entry('PRICE-DATE', 'price', 10).replace('source: "Port 1:1 từ Python"', 'source: NO, decided_on: 2026-11-12');
    const res = readCatalogYaml(folder({ 'price.yaml': text }));
    expect(res.issues.map(formatIssue)).toEqual([]);
    expect(res.rules[0]!.decision).toMatchObject({ source: 'NO', decided_on: '2026-11-12' });
  });

  it('the real catalog is the five files of the plan', () => {
    const dir = path.join(process.cwd(), 'rules', 'catalog');
    expect(fs.readdirSync(dir).sort()).toEqual(['description.yaml', 'name.yaml', 'pre-check.yaml', 'price.yaml', 'season-image.yaml']);
  });
});

describe('ruleAppliesTo: how a rule links to a product type', () => {
  const audited = (method?: (typeof PRICE_METHODS)[number]) => ({ audited: true, price: method ? ({ method } as never) : undefined });
  const skipped = { audited: false, price: undefined };

  it('no `applies_to`: every audited product type, never a not-audited one', () => {
    expect(ruleAppliesTo({}, audited('fixed'))).toBe(true);
    expect(ruleAppliesTo({}, audited())).toBe(true);
    expect(ruleAppliesTo({}, skipped)).toBe(false);
  });

  it('`audited: false`: only the not-audited product types', () => {
    expect(ruleAppliesTo({ applies_to: { audited: false } }, skipped)).toBe(true);
    expect(ruleAppliesTo({ applies_to: { audited: false } }, audited('fixed'))).toBe(false);
  });

  it('`price_method`: only audited product types with that method', () => {
    expect(ruleAppliesTo({ applies_to: { price_method: 'nesting' } }, audited('nesting'))).toBe(true);
    expect(ruleAppliesTo({ applies_to: { price_method: 'nesting' } }, audited('fixed'))).toBe(false);
    expect(ruleAppliesTo({ applies_to: { price_method: 'nesting' } }, audited())).toBe(false);
    expect(ruleAppliesTo({ applies_to: { price_method: 'nesting' } }, skipped)).toBe(false);
  });

  describe("on today's real product types", () => {
    const { rules } = readCatalogYaml();
    const active = rules.filter((r) => r.status === 'active');
    const refs = active.filter((r) => r.id.startsWith('PRICE-REF-'));

    it('the 8 PRICE-REF rules are 1:1 with the 8 price methods', () => {
      expect(refs.map((r) => r.applies_to)).toHaveLength(PRICE_METHODS.length);
      expect(refs.map((r) => (r.applies_to && 'price_method' in r.applies_to ? r.applies_to.price_method : null)).sort()).toEqual([...PRICE_METHODS].sort());
    });

    it('a not-audited product type gets PRE-NOT-AUDITED and no price rule; an audited one gets exactly its own PRICE-REF', () => {
      const types = standardModelFromLegacyFiles().productTypes;
      expect(types.length).toBeGreaterThan(50);
      for (const pt of types) {
        const ids = active.filter((r) => ruleAppliesTo(r, pt)).map((r) => r.id);
        if (!pt.audited) {
          expect(ids, pt.configuration).toEqual(['PRE-NOT-AUDITED']);
          continue;
        }
        expect(ids, pt.configuration).not.toContain('PRE-NOT-AUDITED');
        const own = ids.filter((id) => id.startsWith('PRICE-REF-'));
        expect(own, pt.configuration).toHaveLength(pt.price ? 1 : 0);
      }
    });
  });
});
