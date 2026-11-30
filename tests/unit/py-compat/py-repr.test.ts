// Python str()/repr()/truthiness facts (from Python 3.12) for the values that reach check reason text.
import { expect, it } from 'vitest';
import { pyRepr, pyStr, pyStrRepr, pyTruthy } from '@/lib/py-compat/py-repr';
import { PyFloat } from '@/lib/py-compat/py-float';

it.each([
  ['Pop-up', "'Pop-up'"], ["it's", '"it\'s"'], ['say "hi"', '\'say "hi"\''], ['both \' and "', '\'both \\\' and "\''],
  ['back\\slash', "'back\\\\slash'"], ['tab\tnew\nline', "'tab\\tnew\\nline'"], ['nbsp x', "'nbsp\\xa0x'"],
  ['é café', "'é café'"], ['zero​width', "'zero\\u200bwidth'"], ['\x7f', "'\\x7f'"], ['😀', "'😀'"],
  ['\u{e0001}', "'\\U000e0001'"],
])('repr(%j)', (s, want) => expect(pyStrRepr(s)).toBe(want));

it('str() and repr() of other values', () => {
  expect(pyRepr(['12_day', 'suncatcher'])).toBe("['12_day', 'suncatcher']");
  expect([pyStr(null), pyStr(true), pyStr(new PyFloat(19)), pyStr(19), pyStr(new PyFloat(1e16)), pyStr(0.1)])
    .toEqual(['None', 'True', '19.0', '19', '1e+16', '0.1']);
  expect(pyRepr({ a: [1, 'b'] })).toBe("{'a': [1, 'b']}");
  expect(pyRepr(new Set())).toBe('set()');
});

it('truthiness', () => {
  expect([0, new PyFloat(0), '', [], {}, null, undefined, NaN, 'x', [0], new Map([[1, 1]])].map(pyTruthy))
    .toEqual([false, false, false, false, false, false, false, true, true, true, true]);
});
