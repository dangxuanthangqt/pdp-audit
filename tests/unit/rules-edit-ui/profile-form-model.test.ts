// The product type form as data (plan 261202-0025 phase 05): a profile value → the state of the form → the same value.
// Round trip on the 72 real profiles of the seed (no field lost, nothing added), then what the form does that a copy
// cannot: keep what it does not show, send what is typed as typed (the server says what is wrong), omit what is empty.
import { describe, expect, it } from 'vitest';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { toForm, toValue, type ProfileForm } from '@/components/features/rules-edit/profile/profile-form-model';
import { newRid } from '@/components/features/rules-edit/profile/form-primitives';
import { readNumber } from '@/components/features/rules-edit/profile/form-text-number';

const seed = (): ProductType[] => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return read.data.productTypes;
};
const plain = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;
const typeOf = (configuration: string): ProductType => structuredClone(seed().find((p) => p.configuration === configuration)!);
const edit = (p: ProductType, change: (f: ProfileForm) => void): Record<string, unknown> => {
  const form = toForm(p);
  change(form);
  return toValue(form);
};

describe('round trip', () => {
  it('every one of the 72 real profiles comes back exactly as it went in', () => {
    const all = seed();
    expect(all).toHaveLength(72);
    for (const p of all) expect(toValue(toForm(p)), p.configuration).toStrictEqual(plain(p));
  });

  it('the seed uses all 8 price methods and the rarely used parts (so the round trip above means something)', () => {
    const text = JSON.stringify(seed());
    for (const method of ['fixed', 'variants', 'wreath_age', 'nesting', 'peer_mode', 'by_pack_size', 'by_variant_keyword', 'pack']) expect(text, method).toContain(`"method":"${method}"`);
    for (const part of ['single_item', 'title_variants', 'manual_prices', 'card_bouquet_bundles', 'fixed_by_pack_size', '"rule":"pass_all"', '"old":', 'not-sold', '"unknown"', '"note"', '"notes"', 'old_exempt']) expect(text, part).toContain(part);
  });

  it('a form made from a frozen value does not change it', () => {
    const frozen = Object.freeze(structuredClone(typeOf('Little Blooms')));
    expect(() => toForm(frozen)).not.toThrow();
  });
});

describe('row ids', () => {
  const ridsOf = (p: ProductType) => {
    const f = toForm(p);
    return [f.price.packs, f.price.bundles, f.price.titleVariants, f.name.patterns, f.notes].map((rows) => rows.map((r) => r.rid));
  };

  it('rows that come with a profile are numbered by position, the same every time (the server renders the form, the browser builds it again)', () => {
    const bundle = typeOf('Bouquet & Card Bundle');
    toForm(typeOf('Little Blooms')); // another form built in between must change nothing
    expect(ridsOf(bundle)).toEqual(ridsOf(typeOf('Bouquet & Card Bundle')));
    expect(ridsOf(bundle)[1]!.slice(0, 3)).toEqual(['i0', 'i1', 'i2']);
  });

  it('rows added by the person never reuse one of them', () => {
    const added = [newRid(), newRid()];
    expect(added.every((id) => /^n\d+$/.test(id))).toBe(true);
    expect(new Set(added).size).toBe(2);
  });
});

describe('what the form keeps and drops', () => {
  it('switching the price method keeps the old method\'s fields and sends only the new one\'s; switching back restores them', () => {
    const little = typeOf('Little Blooms'); // peer_mode with fixed_by_pack_size and packs
    const form = toForm(little);
    form.price.method = 'pack';
    const asPack = toValue(form).price as Record<string, unknown>;
    expect(asPack).toMatchObject({ method: 'pack', packs: little.price && 'packs' in little.price ? little.price.packs : undefined });
    expect(asPack).not.toHaveProperty('fixed_by_pack_size');
    form.price.method = 'peer_mode';
    expect(toValue(form)).toStrictEqual(plain(little));
  });

  it('audit off: price and name are not sent (the schema forbids them) and come back when audit is on again', () => {
    const card = typeOf('Lovepop Card');
    const form = toForm(card);
    form.audited = false;
    const off = toValue(form);
    expect(off).not.toHaveProperty('price');
    expect(off).not.toHaveProperty('name');
    expect(off).toMatchObject({ audited: false, configuration: 'Lovepop Card' });
    form.audited = true;
    expect(toValue(form)).toStrictEqual(plain(card));
  });

  it('a name kind keeps the other two: pattern list, shared set and "no name check" are three boxes', () => {
    const card = typeOf('Lovepop Card');
    const value = edit(card, (f) => (f.name.kind = 'pass_all'));
    expect(value.name).toStrictEqual({ rule: 'pass_all' });
    const none = edit(card, (f) => (f.name.kind = 'none'));
    expect(none).not.toHaveProperty('name');
  });

  it('Cover / Inside "auto" without a decision is no description at all; anything else is written', () => {
    const card = typeOf('Lovepop Card');
    const noDecision = { by: '', on: '', source: '', note: '' };
    expect(edit(card, (f) => Object.assign(f.description, { coverInside: 'auto', decision: noDecision }))).not.toHaveProperty('description');
    expect(edit(card, (f) => (f.description.coverInside = 'auto')).description).toMatchObject({ cover_inside: 'auto', decision: { decided_by: 'Vi' } });
    expect(edit(card, (f) => Object.assign(f.description, { coverInside: 'front', decision: noDecision })).description).toStrictEqual({ cover_inside: 'front' });
  });

  it('a decision with nothing typed is not written; one typed field makes the other required ones go as empty text (the server complains in the right box)', () => {
    const card = typeOf('Lovepop Card');
    const none = edit(card, (f) => {
      f.decision = { by: '', on: '', source: '', note: '' };
    });
    expect(none).not.toHaveProperty('decision');
    const partial = edit(card, (f) => {
      f.decision = { by: 'Vi', on: '', source: '', note: '' };
    });
    expect(partial.decision).toStrictEqual({ decided_by: 'Vi', source: '' });
  });

  it('empty optional lists are not written (notes, pattern list)', () => {
    const value = edit(typeOf('Lovepop Card'), (f) => (f.notes = []));
    expect(value).not.toHaveProperty('notes');
  });
});

describe('what is typed goes out as typed', () => {
  it('numbers: 12.99 and 12,99 are numbers; anything else stays text for the server to refuse', () => {
    expect(readNumber('12.99')).toBe(12.99);
    expect(readNumber('12,99')).toBe(12.99);
    expect(readNumber(' 15 ')).toBe(15);
    expect(readNumber('-3')).toBe(-3);
    expect(readNumber('abc')).toBe('abc');
    expect(readNumber('')).toBe('');
    expect(readNumber('1,2,3')).toBe('1,2,3');
    expect(readNumber('1,234')).toBe('1,234'); // a thousands separator, not 1.234: the server refuses the text
    expect(readNumber('1,2345')).toBe(1.2345);
    expect(readNumber('0,125')).toBe('0,125');
    expect(readNumber('12,5')).toBe(12.5);
  });

  it('a price typed as text is sent as that text; "one price" with nothing typed is sent as empty text, not as "not declared"', () => {
    const card = typeOf('Lovepop Card');
    const typed = edit(card, (f) => {
      f.price.fixed.nonLicense = { kind: 'number', amount: 'abc', old: '', new: '' };
      f.price.fixed.license = { kind: 'number', amount: '', old: '', new: '' };
    });
    expect((typed.price as { prices: unknown }).prices).toStrictEqual({ non_license: 'abc', license: '' });
  });

  it('old/new, not sold, unknown and not declared', () => {
    const value = edit(typeOf('Lovepop Card'), (f) => {
      f.price.fixed.nonLicense = { kind: 'oldnew', amount: '', old: '10', new: '12,5' };
      f.price.fixed.license = { kind: 'not-sold', amount: '', old: '', new: '' };
    });
    expect((value.price as { prices: unknown }).prices).toStrictEqual({ non_license: { old: 10, new: 12.5 }, license: 'not-sold' });
    const none = edit(typeOf('Lovepop Card'), (f) => (f.price.fixed.license = { kind: 'none', amount: '', old: '', new: '' }));
    expect((none.price as { prices: Record<string, unknown> }).prices).not.toHaveProperty('license');
  });

  it('no price method: no price part', () => {
    expect(edit(typeOf('Lovepop Card'), (f) => (f.price.method = ''))).not.toHaveProperty('price');
  });
});
