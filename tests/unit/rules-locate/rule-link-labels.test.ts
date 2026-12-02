// A link to a place needs its plain name in both languages: every param of the real catalog has one, so a new parameter cannot land
// without the words its "Sửa quy tắc này" link shows (the chip would otherwise fall back to the raw field name).
import { describe, expect, it } from 'vitest';
import { ruleParamField } from '@/lib/rules/locate/rule-param-field';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import en from '@/messages/en/rule-links.json';
import vi from '@/messages/vi/rule-links.json';

type Tree = { [key: string]: string | Tree };
const at = (tree: Tree, path: string[]): unknown => path.reduce<unknown>((node, key) => (node && typeof node === 'object' ? (node as Tree)[key] : undefined), tree);
const params = [...new Set(readCatalogYaml().rules.flatMap((r) => r.params))];

describe('rule link labels', () => {
  it('every param of the real catalog is named in vi and en', () => {
    expect(params.length).toBeGreaterThan(10);
    for (const param of params) {
      const field = ruleParamField(param)!;
      const path = field.kind === 'profile' ? ['target', 'profile', field.field] : ['target', 'shared', field.unit, field.field];
      for (const messages of [vi, en]) expect(typeof at(messages, path), `${param} → ${path.join('.')}`).toBe('string');
    }
  });
});
