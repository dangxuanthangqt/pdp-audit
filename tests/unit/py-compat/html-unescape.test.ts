import { describe, expect, it } from 'vitest';
import { htmlUnescape } from '@/lib/py-compat/html-unescape';
import { readGoldenJson } from '../../helpers/golden-fixtures';

const cases = readGoldenJson<{ html_unescape: { input: string; output: string }[] }>('pycompat-cases.json').html_unescape;

describe('htmlUnescape vs CPython 3.12 html.unescape (pycompat-cases.json html_unescape)', () => {
  it('has the 57 golden cases', () => expect(cases).toHaveLength(57));

  it.each(cases.map((c) => [c.input, c] as const))('%j', (_t, c) => {
    expect(htmlUnescape(c.input)).toBe(c.output);
  });

  it('returns a string without & untouched', () => expect(htmlUnescape('plain text')).toBe('plain text'));

  it('keeps unknown names, bare ampersands and over-long runs as they are', () => {
    expect(htmlUnescape('&' + 'x'.repeat(40) + ';')).toBe('&' + 'x'.repeat(40) + ';');
    expect(htmlUnescape('&&amp;')).toBe('&&');
  });

  it('handles huge numeric references like Python (replacement character)', () => {
    expect(htmlUnescape(`&#${'9'.repeat(30)};`)).toBe('�');
    expect(htmlUnescape(`&#x${'f'.repeat(30)};`)).toBe('�');
  });

  it('drops the C1 / non-character code points that are not remapped and maps windows-1252 ones', () => {
    expect(htmlUnescape('&#x7f;&#xfdd0;&#xfffe;&#1;')).toBe('');
    expect(htmlUnescape('&#x81;&#x8d;')).toBe('\x81\x8d');
    expect(htmlUnescape('&#x91;x&#x92;')).toBe('‘x’');
  });
});
