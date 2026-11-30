// Python walks sets where the TS port has to pick an order (hash order differs from run to run there). The port picks a
// documented, input-order-independent one: tests feed the same data in different orders and expect the same answer.
import { expect, it } from 'vitest';
import { FAIL, MANUAL } from '@/lib/checks/model';
import { licenseBrandMap, licenseCheck, licenseRegex } from '@/lib/checks/naming/license';
import { spelling } from '@/lib/checks/naming/spelling-recipient';
import { occasionOf } from '@/lib/checks/price/wreath-nesting';
import type { PriceCore } from '@/lib/checks/price/price-core';
import type { SpellChecker } from '@/lib/checks/spelling/py-spellchecker';
import type { OdooProduct } from '@/lib/domain/odoo-product';

const permutations = <T>(xs: T[]): T[][] =>
  xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));

const odoo = (extra: Partial<OdooProduct>): OdooProduct => ({ record_id: 'r', sku: 'S', license_name: 'Star Wars', license_brand: 'Star Wars', ...extra }) as OdooProduct;

it('N7: with several other license names in a title the answer does not depend on the order of the name set', () => {
  const brands = { 'Mickey Mouse': 'Disney', 'Harry Potter': 'Warner Bros', Wicked: 'Universal', 'Star Wars': 'Star Wars' };
  const title = 'Harry Potter Wicked Mickey Mouse Pop-Up Card';
  const answers = new Set<string>();
  for (const names of permutations(['Mickey Mouse', 'Harry Potter', 'Wicked'])) {
    const otherRx = new Map(names.map((n) => [n, licenseRegex(n, false, true, 'd')] as const));
    const r = licenseCheck({ brands, otherRx }, title, odoo({}));
    expect(r.status).toBe(FAIL);
    answers.add(`${r.reason}|${JSON.stringify(r.detail)}`);
  }
  expect([...answers]).toEqual(["Title names 'Harry Potter' (Warner Bros), but the Odoo license is 'Star Wars' (Star Wars)|{\"other\":[\"Harry Potter\",\"Wicked\",\"Mickey Mouse\"]}"]);

  // unknown brands: the MANUAL message lists the names in title order, whatever the set order
  const unknownRx = (names: string[]) => new Map(names.map((n) => [n, licenseRegex(n, false, true, 'd')] as const));
  for (const names of permutations(['Zorblax Heroes', 'Quuxland'])) {
    const r = licenseCheck({ brands: {}, otherRx: unknownRx(names) }, 'Quuxland and Zorblax Heroes Card', odoo({ license_brand: null }));
    expect(r.status).toBe(MANUAL);
    expect(r.reason).toContain("Title names 'Quuxland', 'Zorblax Heroes'");
  }
});

it('N7: the first name written in the title is the one a FAIL quotes, even when it is the last in the set', () => {
  const brands = { Friend: 'A', Friends: 'B' };
  const rx = (n: string) => licenseRegex(n, false, true, 'd');
  for (const names of permutations(['Friends', 'Friend'])) {
    const r = licenseCheck({ brands, otherRx: new Map(names.map((n) => [n, rx(n)] as const)) }, 'Friends Friend Card', odoo({ license_brand: 'Z' }));
    expect(r.reason).toContain("Title names 'Friends' (B)");
  }
});

it('license brand vote: a tie goes to the brand counted first, so it follows the order of the Odoo rows', () => {
  const a = odoo({ license_brand: 'Brand A' });
  const b = odoo({ license_brand: 'Brand B' });
  expect(licenseBrandMap([a, b])['Star Wars']).toBe('Brand A');
  expect(licenseBrandMap([b, a])['Star Wars']).toBe('Brand B');
  expect(licenseBrandMap([b, a, a])['Star Wars']).toBe('Brand A'); // the majority still wins
});

it('price occasion: equal-length names that both occur in the title resolve by name, not by set order', () => {
  const prod = { handle: 'h', title: 'Cake for Easter and Passover', odoo: null } as never;
  for (const names of permutations(['Passover', 'Easter ', 'Birthday'].map((s) => s.trim()))) {
    const core = { occasionNames: new Set(names) } as unknown as PriceCore;
    expect(occasionOf(core, prod, odoo({ occasion: null }))).toBe('Passover'); // longest first; "Easter"/"Birthday" are shorter
  }
  for (const names of permutations(['Easter', 'Spring', 'Summer'])) {
    const core = { occasionNames: new Set(names) } as unknown as PriceCore;
    expect(occasionOf(core, { handle: 'h', title: 'Summer Spring Easter card' } as never, odoo({ occasion: null }))).toBe('Easter');
  }
});

it('N5 spelling: words that differ only in case are listed in a fixed order', () => {
  const spell: SpellChecker = { unknown: (words) => new Set([...words].filter((w) => w === 'zzqx')) };
  const words = { whitelist: new Set<string>(), licenseWords: new Set<string>() };
  for (const title of ['Zzqx zzqx Card', 'zzqx Zzqx Card']) {
    const r = spelling(spell, words, title);
    expect(r.reason).toBe("Possible typo: 'Zzqx', 'zzqx'");
    expect(r.detail).toEqual({ words: ['Zzqx', 'zzqx'] });
  }
});
