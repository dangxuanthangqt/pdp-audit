// The three forms of `source_ref` the app writes, read for people; anything else is kept as written.
import { describe, expect, it } from 'vitest';
import { readSourceRef } from '@/lib/views/rule-history-source-ref';

const SHA = 'abcdef0123456789'.repeat(4);

describe('readSourceRef', () => {
  it('a file import: the name and the first 12 characters of the sha', () => {
    expect(readSourceRef(`file:rules 72.json;sha256:${SHA}`)).toEqual({ kind: 'file', name: 'rules 72.json', hash: 'abcdef012345' });
    expect(readSourceRef(`file:${'x'.repeat(300)}.json;sha256:${SHA}`)).toMatchObject({ kind: 'file', name: `${'x'.repeat(300)}.json` });
  });

  it('an undo, and the original rules (a bare sha)', () => {
    expect(readSourceRef('undo:12')).toEqual({ kind: 'undo', of: 12 });
    expect(readSourceRef(SHA)).toEqual({ kind: 'hash', hash: 'abcdef012345' });
  });

  it('nothing: null; a form it does not know (or a damaged one) is returned as written', () => {
    expect(readSourceRef(null)).toBeNull();
    expect(readSourceRef('')).toBeNull();
    for (const odd of ['undo:0', 'undo:abc', 'file:a.json;sha256:short', 'file:;sha256:' + SHA, 'ticket-77', SHA.toUpperCase()]) {
      expect(readSourceRef(odd)).toEqual({ kind: 'raw', text: odd });
    }
  });
});
