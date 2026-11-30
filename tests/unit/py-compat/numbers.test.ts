import { describe, expect, it } from 'vitest';
import { money, samePrice } from '@/lib/checks/model';
import { isPyFloatParsable, pyFloatParse, pyFloatRepr, pyIntParse } from '@/lib/py-compat/py-float';
import { pyFormatFixed, pyRound } from '@/lib/py-compat/py-number-format';
import { PyFloat } from '@/lib/py-compat/py-float';
import { asNumber, readGoldenJson, untag } from '../../helpers/golden-fixtures';

interface FloatCase {
  value: unknown;
  repr: string;
  str: string;
  round2: unknown;
  f2: string;
  f0: string;
  comma0: string;
  comma2: string;
  is_integer: boolean;
  money: string;
  json: string;
  int: number | bigint | null;
}
interface Numbers {
  floats: FloatCase[];
  ints: { value: number | bigint; repr: string; float_repr: string; json: string; comma: string }[];
  float_tokens: { token: string; ok?: unknown; error?: string }[];
  int_tokens: { token: string; ok?: number | bigint; error?: string }[];
  money_none: string;
  same_price_pairs: { a: unknown; b: unknown; same_price: boolean }[];
}

const N = readGoldenJson<{ numbers: Numbers }>('pycompat-cases.json').numbers;
const sameNumber = (got: number, want: number) => expect(Object.is(got, want) || got === want).toBe(true);

describe('py-compat numbers vs CPython 3.12 (pycompat-cases.json numbers)', () => {
  it.each(N.floats.map((c) => [c.repr, c] as const))('float %s: repr, round, format, money', (_r, c) => {
    const v = asNumber(c.value);
    expect(pyFloatRepr(v)).toBe(c.repr);
    expect(pyFloatRepr(v)).toBe(c.str);
    sameNumber(pyRound(v, 2), asNumber(c.round2));
    expect(pyFormatFixed(v, 2)).toBe(c.f2);
    expect(pyFormatFixed(v, 0)).toBe(c.f0);
    expect(pyFormatFixed(v, 0, { thousands: true })).toBe(c.comma0);
    expect(pyFormatFixed(v, 2, { thousands: true })).toBe(c.comma2);
    expect(Number.isInteger(v)).toBe(c.is_integer);
    expect(money(new PyFloat(v))).toBe(c.money);
    expect(money(v)).toBe(c.money);
    expect(new PyFloat(v).toString()).toBe(c.repr);
    if (c.int !== null) expect(BigInt(Math.trunc(v))).toBe(BigInt(c.int));
  });

  it.each(N.ints.map((c) => [c.repr, c] as const))('int %s: repr and float repr', (_r, c) => {
    expect(c.value.toString()).toBe(c.repr);
    expect(pyFloatRepr(Number(c.value))).toBe(c.float_repr);
  });

  it.each(N.float_tokens.map((c) => [JSON.stringify(c.token), c] as const))('float(%s)', (_t, c) => {
    expect(isPyFloatParsable(c.token)).toBe(c.error === undefined);
    if (c.error !== undefined) expect(() => pyFloatParse(c.token)).toThrow(/ValueError/);
    else sameNumber(pyFloatParse(c.token), asNumber(c.ok));
  });

  it.each(N.int_tokens.map((c) => [JSON.stringify(c.token), c] as const))('int(%s)', (_t, c) => {
    if (c.error !== undefined) expect(() => pyIntParse(c.token)).toThrow(/ValueError/);
    else expect(pyIntParse(c.token)).toBe(Number(c.ok));
  });

  it('money(None)', () => {
    expect(money(null)).toBe(N.money_none);
    expect(money(undefined)).toBe(N.money_none);
  });

  it.each(N.same_price_pairs.map((c, i) => [i, c] as const))('same_price pair #%i', (_i, c) => {
    const arg = (v: unknown) => untag(v) as number | string | PyFloat | null;
    expect(samePrice(arg(c.a), arg(c.b))).toBe(c.same_price);
  });
});
