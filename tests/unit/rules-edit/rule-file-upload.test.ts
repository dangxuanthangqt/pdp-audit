// A rules file given to the app (web upload or CLI): only `.json`, a JSON or plain-text type, at most
// MAX_RULE_FILE_BYTES, valid UTF-8 (a BOM is dropped from the text, not from the hash), sha256 of the original bytes.
// Nothing is written to disk.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decodeRuleFileBytes, MAX_RULE_FILE_BYTES, readRuleFileUpload, RuleFileRefused } from '@/lib/rules/edit/rule-file-upload';
import { realFileText } from './rules-edit-fixtures';

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const file = (parts: BlobPart[], name: string, type: string) => new File(parts, name, { type });
async function refusal(p: Promise<unknown>): Promise<RuleFileRefused> {
  try {
    await p;
  } catch (e) {
    if (e instanceof RuleFileRefused) return e;
    throw e;
  }
  throw new Error('expected RuleFileRefused');
}

describe('decodeRuleFileBytes', () => {
  it('text and sha256 of the bytes; a BOM leaves the text but not the hash', () => {
    const plain = Buffer.from('{"a": "Giá"}\n', 'utf8');
    expect(decodeRuleFileBytes('r.json', plain)).toEqual({ fileName: 'r.json', text: '{"a": "Giá"}\n', sha256: sha(plain) });
    const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), plain]);
    expect(decodeRuleFileBytes('r.json', bom)).toEqual({ fileName: 'r.json', text: '{"a": "Giá"}\n', sha256: sha(bom) });
  });

  it('bytes that are not UTF-8, an empty file and a file over the limit are refused', () => {
    expect(() => decodeRuleFileBytes('r.json', Buffer.from([0x7b, 0xff, 0xfe, 0x7d]))).toThrow(expect.objectContaining({ status: 400, message: expect.stringMatching(/UTF-8/) }));
    expect(() => decodeRuleFileBytes('r.json', Buffer.alloc(0))).toThrow(expect.objectContaining({ status: 400, message: expect.stringMatching(/empty/) }));
    expect(() => decodeRuleFileBytes('r.json', Buffer.alloc(MAX_RULE_FILE_BYTES + 1, 32))).toThrow(expect.objectContaining({ status: 413 }));
    expect(decodeRuleFileBytes('r.json', Buffer.alloc(MAX_RULE_FILE_BYTES, 32)).text).toHaveLength(MAX_RULE_FILE_BYTES);
  });

  it('the file name is cleaned: no `;`, no control characters, one space at most, 200 characters with the extension kept', () => {
    const name = (n: string) => decodeRuleFileBytes(n, Buffer.from('{}')).fileName;
    expect(name('a.json;sha256:deadbeef')).toBe('a.jsonsha256:deadbeef');
    expect(name('x;sha256:deadbeef.json')).toBe('xsha256:deadbeef.json');
    expect(name('line1\nline2\r\u0000\u007f.json')).toBe('line1line2.json');
    expect(name('  a   b \u00a0 c .json')).toBe('a b c .json');
    const long = name(`${'x'.repeat(5000)}.json`);
    expect(long).toHaveLength(200);
    expect(long.endsWith('x.json')).toBe(true);
    expect(name('y'.repeat(5000))).toHaveLength(200);
  });

  it('a real export is far below the limit (the limit is a guard, not a fit)', () => {
    expect(Buffer.byteLength(realFileText())).toBeLessThan(MAX_RULE_FILE_BYTES / 5);
  });
});

describe('readRuleFileUpload', () => {
  it('accepts .json with application/json, text/plain or no type', async () => {
    for (const type of ['application/json', 'text/plain', '']) {
      const res = await readRuleFileUpload(file(['{}'], 'Rules.JSON', type));
      expect([res.fileName, res.text]).toEqual(['Rules.JSON', '{}']);
    }
  });

  it('refuses another extension or type (415), a file over the limit (413), and keeps only the base name', async () => {
    expect((await refusal(readRuleFileUpload(file(['{}'], 'rules.xlsx', 'application/json')))).status).toBe(415);
    expect((await refusal(readRuleFileUpload(file(['{}'], 'rules.json', 'application/zip')))).status).toBe(415);
    expect((await refusal(readRuleFileUpload(file([new Uint8Array(MAX_RULE_FILE_BYTES + 1)], 'rules.json', 'application/json')))).status).toBe(413);
    expect((await readRuleFileUpload(file(['{}'], '..\\..\\etc/passwd.json', 'application/json'))).fileName).toBe('passwd.json');
  });

  it('a name that tries to forge the sha256 part of the history reference loses its `;` and its control characters', async () => {
    const res = await readRuleFileUpload(file(['{}'], 'r.json;sha256:deadbeef\n.json', 'application/json'));
    expect(res.fileName).toBe('r.jsonsha256:deadbeef.json');
    expect((await readRuleFileUpload(file(['{}'], `${'n'.repeat(5000)}.json`, 'application/json'))).fileName).toHaveLength(200);
  });
});
