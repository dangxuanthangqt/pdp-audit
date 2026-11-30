// The word list is found through getProjectRoot(), not through a bare process.cwd().
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, expect, it, vi } from 'vitest';

const root = vi.hoisted(() => ({ dir: '' }));
vi.mock('@/lib/db/paths', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db/paths')>()), getProjectRoot: () => root.dir }));

import { readWordList } from '@/lib/checks/spelling/word-list';

root.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-wordlist-'));
afterAll(() => fs.rmSync(root.dir, { recursive: true, force: true }));

it('resolves the default word list file from the project root', () => {
  fs.mkdirSync(path.join(root.dir, 'assets', 'spelling'), { recursive: true });
  fs.writeFileSync(path.join(root.dir, 'assets', 'spelling', 'pyspellchecker-en-0.9.1.json.gz'), gzipSync(JSON.stringify({ words: ['cat', 'dog'], longest_word_length: 3 })));
  const list = readWordList();
  expect([...list.words]).toEqual(['cat', 'dog']);
  expect(list.longestWordLength).toBe(3);
});

it('a missing word list is a readable error naming the file, not a path from the wrong directory', () => {
  expect(() => readWordList(path.join('assets', 'nope.json.gz'))).toThrow(/Spelling word list assets[\\/]nope\.json\.gz could not be read/);
});
