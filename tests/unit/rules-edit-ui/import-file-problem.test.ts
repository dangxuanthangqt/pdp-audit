// What the import screen checks about a file BEFORE sending it (extension, empty, size: from the name and size only, the
// content is never read) and how it words the server's refusals. The 2 MB limit is copied to the client (the server
// module pulls node:crypto), so this test pins the copy to the server's constant.
import { describe, expect, it } from 'vitest';
import { fileNameParts, importFileProblem, MAX_IMPORT_FILE_BYTES, MAX_IMPORT_FILE_MB, serverFileProblem, takeFirstFile } from '@/components/features/rules-edit/import/import-file-problem';
import { ApiError } from '@/components/features/shared/api-client';
import { MAX_RULE_FILE_BYTES } from '@/lib/rules/edit/rule-file-upload';

describe('import file limit', () => {
  it('is the server limit, in bytes and in MB', () => {
    expect(MAX_IMPORT_FILE_BYTES).toBe(MAX_RULE_FILE_BYTES);
    expect(MAX_IMPORT_FILE_MB).toBe(MAX_RULE_FILE_BYTES / 1024 / 1024);
  });
});

describe('importFileProblem', () => {
  it('accepts a .json file of any letter case up to the limit', () => {
    expect(importFileProblem({ name: 'rules.json', size: 1000 })).toBeNull();
    expect(importFileProblem({ name: 'RULES.JSON', size: MAX_IMPORT_FILE_BYTES })).toBeNull();
  });

  it('refuses another extension, an empty file and a file over the limit, in that order', () => {
    expect(importFileProblem({ name: 'rules.txt', size: 10 })).toEqual({ code: 'notJson' });
    expect(importFileProblem({ name: 'rules.json.txt', size: 10 })).toEqual({ code: 'notJson' });
    expect(importFileProblem({ name: 'rules.json', size: 0 })).toEqual({ code: 'empty' });
    expect(importFileProblem({ name: 'rules.json', size: MAX_IMPORT_FILE_BYTES + 1 })).toEqual({ code: 'tooLarge', values: { mb: '2' } });
    expect(importFileProblem({ name: 'a.csv', size: 0 })).toEqual({ code: 'notJson' });
  });
});

describe('takeFirstFile', () => {
  it('takes the first file and says when there were more', () => {
    const a = new File(['a'], 'a.json');
    const b = new File(['b'], 'b.json');
    expect(takeFirstFile([a, b])).toEqual({ file: a, many: true });
    expect(takeFirstFile([a])).toEqual({ file: a, many: false });
    expect(takeFirstFile([])).toEqual({ file: null, many: false });
  });
});

describe('fileNameParts', () => {
  it('keeps a short name whole and cuts a long one in the middle, keeping the end with the extension', () => {
    expect(fileNameParts('rules.json')).toEqual({ head: 'rules.json', tail: '', cut: false });
    const long = `${'a'.repeat(40)}-last-part.json`;
    const parts = fileNameParts(long);
    expect(parts.cut).toBe(true);
    expect(parts.head + parts.tail).toBe(long);
    expect(parts.tail.endsWith('.json')).toBe(true);
  });
});

describe('serverFileProblem', () => {
  const refused = (status: number, code?: string) => new ApiError('x', status, code ? { error: 'x', code } : { error: 'x' });

  it('words the refusals of the upload route', () => {
    expect(serverFileProblem(refused(415, 'bad-type'))).toEqual({ code: 'notJson' });
    expect(serverFileProblem(refused(413, 'too-large'))).toEqual({ code: 'tooLarge', values: { mb: '2' } });
    expect(serverFileProblem(refused(413))).toEqual({ code: 'tooLarge', values: { mb: '2' } });
    expect(serverFileProblem(refused(400, 'empty'))).toEqual({ code: 'empty' });
    expect(serverFileProblem(refused(400, 'not-utf8'))).toEqual({ code: 'notUtf8' });
    expect(serverFileProblem(refused(400))).toEqual({ code: 'unreadable' });
    expect(serverFileProblem(refused(411))).toEqual({ code: 'unreadable' });
    expect(serverFileProblem(refused(500, 'RULES_UNREADABLE'))).toEqual({ code: 'rulesUnreadable' });
  });

  it('leaves the rest (network, other statuses, a plain Error) to the generic error text', () => {
    expect(serverFileProblem(new ApiError('network', 0, null, 'network'))).toBeNull();
    expect(serverFileProblem(refused(500))).toBeNull();
    expect(serverFileProblem(new Error('boom'))).toBeNull();
  });
});
