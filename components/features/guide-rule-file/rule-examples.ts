// The example rules files the guide page offers (public/rule-examples/). Plain static files: the page links straight to
// them, nothing builds a path from a URL, and there is no API for them. The page reads the same files with `fs` on each request to show
// them; tests/unit/rules-edit/rule-examples.test.ts runs every one through the real import pipeline.
//
//   minimal.json, every-kind.json   valid; `partial` with `Example …` profiles only (never a shared group)
//   errors/<name>.json              one common mistake each
//   errors/expected.json            per mistake: what the app says (code, place, sentence key and values, technical line)

import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';

export const RULE_EXAMPLES_URL = '/rule-examples';
export const EXAMPLES_DIR = path.join(getProjectRoot(), 'public', 'rule-examples');

/** The valid examples, smallest first. */
export const VALID_EXAMPLES = ['minimal', 'every-kind'] as const;
export type ValidExample = (typeof VALID_EXAMPLES)[number];

/** One problem the app reports for a mistake file. `sentenceKey` is a full message key (`ruleIssues.zod.required`). */
export interface ExpectedIssue {
  readonly code: string;
  readonly unit: string;
  readonly path: string;
  readonly sentenceKey: string;
  readonly params: Readonly<Record<string, string>>;
  /** The English line under the sentence (what the copy button copies). */
  readonly technical: string;
}

export const exampleUrl = (name: ValidExample): string => `${RULE_EXAMPLES_URL}/${name}.json`;
export const mistakeUrl = (name: string): string => `${RULE_EXAMPLES_URL}/errors/${name}.json`;
/** The name a downloaded example gets. */
export const exampleDownloadName = (name: string): string => `pdp-audit-rules-example-${name}.json`;

/** Mistakes in the order the guide shows them (the order of expected.json). */
export function readExpectedMistakes(): Readonly<Record<string, readonly ExpectedIssue[]>> {
  return JSON.parse(fs.readFileSync(path.join(EXAMPLES_DIR, 'errors', 'expected.json'), 'utf8')) as Record<string, readonly ExpectedIssue[]>;
}

/** The text of an example file, for the code block that shows it. */
export function readExampleText(name: string, folder: '' | 'errors'): string {
  return fs.readFileSync(path.join(EXAMPLES_DIR, folder, `${name}.json`), 'utf8');
}
