// The English word list of pyspellchecker 0.9.1 (assets/spelling/, MIT), loaded once per process on first use.
//
// PACKAGING (phase 10): the file is read with fs at run time, relative to the project root (getProjectRoot), so Next's
// output file tracing cannot see it. The production bundle must carry `assets/spelling/**` next to the app, and the
// same goes for `rules/**` and `config/**`, which lib/rules/load-rule-file.ts reads the same way. In a standalone build
// list them under `outputFileTracingIncludes`; a worker started from another cwd must set the project root first.

import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { getProjectRoot } from '@/lib/db/paths';

const WORD_LIST_FILE = path.join('assets', 'spelling', 'pyspellchecker-en-0.9.1.json.gz');

const WordListFile = z.object({
  words: z.array(z.string()).min(1),
  longest_word_length: z.number().int().positive(),
});

export interface WordList {
  words: ReadonlySet<string>;
  /** `WordFrequency.longest_word_length` (45 for the English list). */
  longestWordLength: number;
}

let cached: WordList | undefined;

/** Read and validate the gzipped JSON word list (relative paths resolve from the project root). */
export function readWordList(file: string = WORD_LIST_FILE): WordList {
  const abs = path.resolve(getProjectRoot(), file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(gunzipSync(fs.readFileSync(abs)).toString('utf8'));
  } catch (err) {
    throw new Error(`Spelling word list ${file} could not be read: ${(err as Error).message}`);
  }
  const data = WordListFile.parse(parsed);
  return { words: new Set(data.words), longestWordLength: data.longest_word_length };
}

/** The shipped word list, read on first call and then cached. */
export function loadWordList(): WordList {
  cached ??= readWordList();
  return cached;
}
