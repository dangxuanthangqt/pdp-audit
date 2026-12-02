// "Duplicate" copies the values of a profile but not "who decided": every `decision`, however deep, is dropped, and the
// configuration is emptied for the person to type the new one (plan 261202-0025 phase 05).
import { describe, expect, it } from 'vitest';
import { duplicateOf } from '@/components/features/rules-edit/profile/profile-duplicate';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';

const seed = (): ProductType[] => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return read.data.productTypes;
};
const decisionPaths = (value: unknown, path = ''): string[] => {
  if (Array.isArray(value)) return value.flatMap((v, i) => decisionPaths(v, `${path}[${i}]`));
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => (k === 'decision' ? [`${path}.${k}`] : decisionPaths(v, `${path}.${k}`)));
};

describe('duplicateOf', () => {
  it('drops every decision at every depth and empties the configuration, for all 72 profiles', () => {
    for (const p of seed()) {
      const copy = duplicateOf(p);
      expect(decisionPaths(copy), p.configuration).toEqual([]);
      expect(copy.configuration).toBe('');
    }
  });

  it('there are decisions to drop (pack entries, title variants, bundles, the profile itself)', () => {
    const withDeep = seed().filter((p) => decisionPaths(p).length > 1);
    expect(withDeep.length).toBeGreaterThan(5);
  });

  it('keeps every other value, and does not touch the profile it copies (it may be frozen)', () => {
    const bouquet = seed().find((p) => p.configuration === 'Bouquet')!;
    const frozen = Object.freeze(structuredClone(bouquet));
    const copy = duplicateOf(frozen);
    expect(copy).toMatchObject({ group: bouquet.group, audited: bouquet.audited, price: { method: bouquet.price?.method } });
    expect(JSON.stringify(bouquet)).toContain('decision');
    expect(JSON.stringify(frozen)).toBe(JSON.stringify(bouquet));
  });
});
