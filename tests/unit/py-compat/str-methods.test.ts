import { describe, expect, it } from 'vitest';
import { casefold } from '@/lib/py-compat/casefold';
import {
  nfc,
  pyIsAlpha,
  pyIsAscii,
  pyIsLower,
  pyIsSpace,
  pyIsUpper,
  pyLen,
  pyLstrip,
  pyRstrip,
  pySplitWs,
  pyStrip,
  pyStrLower,
  pyStrUpper,
} from '@/lib/py-compat/str-methods';
import { readGoldenJson } from '../../helpers/golden-fixtures';

interface StrCase {
  input: string;
  casefold: string;
  lower: string;
  upper: string;
  isupper: boolean;
  islower: boolean;
  isalpha: boolean;
  isascii: boolean;
  isspace: boolean;
  strip: string;
  split_ws: string[];
  split_hyphen: string[];
  len: number;
  nfc: string;
  strip_quotes: string;
}

const cases = readGoldenJson<{ str_methods: StrCase[] }>('pycompat-cases.json').str_methods;
const label = (c: StrCase) => JSON.stringify(c.input);

describe('py-compat str methods vs CPython 3.12 (pycompat-cases.json str_methods)', () => {
  it('has the full battery', () => expect(cases.length).toBe(100));

  it.each(cases.map((c) => [label(c), c] as const))('%s', (_l, c) => {
    expect(casefold(c.input)).toBe(c.casefold);
    expect(pyStrLower(c.input)).toBe(c.lower);
    expect(pyStrUpper(c.input)).toBe(c.upper);
    expect(pyIsUpper(c.input)).toBe(c.isupper);
    expect(pyIsLower(c.input)).toBe(c.islower);
    expect(pyIsAlpha(c.input)).toBe(c.isalpha);
    expect(pyIsAscii(c.input)).toBe(c.isascii);
    expect(pyIsSpace(c.input)).toBe(c.isspace);
    expect(pyStrip(c.input)).toBe(c.strip);
    expect(pySplitWs(c.input)).toEqual(c.split_ws);
    expect(c.input.split('-')).toEqual(c.split_hyphen);
    expect(pyLen(c.input)).toBe(c.len);
    expect(nfc(c.input)).toBe(c.nfc);
    // naming.py: raw.lstrip("(\"'“‘[").rstrip(")\"'”’],.:;!?")
    expect(pyRstrip(pyLstrip(c.input, '("\'“‘['), ')"\'”’],.:;!?')).toBe(c.strip_quotes);
  });

  it('strips with an explicit character set like Python', () => {
    expect(pyStrip('xxhixx', 'x')).toBe('hi');
    expect(pyRstrip('https://a.test/?&', '?&')).toBe('https://a.test/');
    expect(pyLstrip('', 'x')).toBe('');
  });
});
