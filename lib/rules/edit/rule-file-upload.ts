// A rules file from outside (the import form, the CLI), checked before any byte is parsed: a `.json` name, a JSON or
// plain-text type (some systems send none), at most MAX_RULE_FILE_BYTES (the real export is about 100 KB: 20 times
// that is room for years of growth, and still small enough that nothing needs a stream), UTF-8. A BOM is dropped from
// the text; the sha256 is of the bytes as they came (it names the file in the history). The file is never written to
// disk and never run: its text goes to prepareRuleChange and, as a draft, into the database.

import { createHash } from 'node:crypto';

export const MAX_RULE_FILE_BYTES = 2 * 1024 * 1024;

export type RuleFileRefusal = 'empty' | 'too-large' | 'not-utf8' | 'bad-type';
const STATUS: Record<RuleFileRefusal, number> = { empty: 400, 'not-utf8': 400, 'too-large': 413, 'bad-type': 415 };

export class RuleFileRefused extends Error {
  readonly status: number;
  constructor(readonly code: RuleFileRefusal, message: string) {
    super(message);
    this.name = 'RuleFileRefused';
    this.status = STATUS[code];
  }
}

export interface RuleFileUpload {
  readonly fileName: string;
  readonly text: string;
  readonly sha256: string;
}

const TYPES = new Set(['application/json', 'text/plain', '']);
const tooLarge = () => new RuleFileRefused('too-large', `The file is larger than ${MAX_RULE_FILE_BYTES / 1024 / 1024} MB.`);

export const MAX_FILE_NAME_LENGTH = 200;
const NAME_JUNK = /[\u0000-\u001f\u007f;]/g;

/**
 * A file name safe to write into the history: the last part of a name written with `/` or `\` (a path from the client
 * never becomes part of anything), no control characters and no `;` (the history reference is `file:<name>;sha256:<hex>`,
 * so a `;` in the name could forge the hash), whitespace collapsed, at most 200 characters with the extension kept.
 */
export function cleanFileName(name: string): string {
  const base = (name.split(/[\\/]/).pop() ?? '').replace(NAME_JUNK, '').replace(/\s+/g, ' ').trim();
  if (base.length <= MAX_FILE_NAME_LENGTH) return base;
  const ext = /\.[A-Za-z0-9]{1,10}$/.exec(base)?.[0] ?? '';
  return base.slice(0, MAX_FILE_NAME_LENGTH - ext.length) + ext;
}

/** Text and hash of the bytes of a rules file (read from a form or from disk). */
export function decodeRuleFileBytes(fileName: string, bytes: Uint8Array): RuleFileUpload {
  if (bytes.byteLength === 0) throw new RuleFileRefused('empty', 'The file is empty.');
  if (bytes.byteLength > MAX_RULE_FILE_BYTES) throw tooLarge();
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new RuleFileRefused('not-utf8', 'The file is not UTF-8 text.');
  }
  return { fileName: cleanFileName(fileName), text: text.replace(/^﻿/, ''), sha256: createHash('sha256').update(bytes).digest('hex') };
}

/** The `file` field of a multipart form. */
export async function readRuleFileUpload(file: Pick<File, 'name' | 'type' | 'size' | 'arrayBuffer'>): Promise<RuleFileUpload> {
  const name = cleanFileName(file.name);
  const type = file.type.split(';')[0]!.trim().toLowerCase();
  if (!name.toLowerCase().endsWith('.json') || !TYPES.has(type)) {
    throw new RuleFileRefused('bad-type', 'Send a .json file (application/json or text/plain).');
  }
  if (file.size > MAX_RULE_FILE_BYTES) throw tooLarge();
  return decodeRuleFileBytes(name, new Uint8Array(await file.arrayBuffer()));
}
