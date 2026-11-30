// Load a rule / config YAML file the way the Python tool does (ruamel.yaml `typ="safe"`, YAML 1.2), then validate it
// with a Zod schema at the boundary. Errors name the file and the key path, e.g.
//   rules/retail_prices.yaml: configurations["Lovepop Card"].prices.license: Invalid input: expected number
//
// Mapping keys: YAML `5: {...}` has an INT key in Python. A JS object would turn it into "5" and reorder it, so a
// mapping whose keys are all integers is returned as a Map<number, …> (insertion order kept, `.get(5)` like
// Python's `.get(5)`). Mappings with string keys become plain objects. Mixed key types are rejected.
// Aliases (`*advent`, `*sentiment`) resolve to the anchored value, as in Python.
//
// Known loss: YAML `13` and `13.0` both become the JS number 13, while Python keeps int vs float (`13.0` prints as
// "13.0", and json.dumps writes it differently). The shipped rule files contain integers only, and the schemas accept
// `number`; a rule that must stay a float needs a PyFloat wrapper in its schema (as py-types does for DB columns).
// The same applies to YAML `1e3`, `.5` and large integers beyond 2^53 (parsed as imprecise numbers).
//
// Loaded values are deep-frozen before they are cached (see deep-freeze.ts): Python re-parses the file on every call,
// so code ported from it that mutates the rules (runner.py setdefault) must copy first.

import fs from 'node:fs';
import path from 'node:path';
import { parseDocument } from 'yaml';
import type { z } from 'zod';
import { getProjectRoot } from '@/lib/db/paths';
import { deepFreeze } from './deep-freeze';

export class RuleFileError extends Error {
  constructor(
    readonly file: string,
    readonly problems: string[],
  ) {
    super(`${file}: ${problems.join('\n' + ' '.repeat(file.length + 2))}`);
    this.name = 'RuleFileError';
  }

  /** One `<file>: <key path>: <message>` line per problem (what the UI shows and DataStatus.rules[].error carries). */
  get lines(): string[] {
    return this.problems.map((p) => `${this.file}: ${p}`);
  }
}

/** Project-relative path for messages (absolute when outside the project). */
function displayName(file: string): string {
  const rel = path.relative(getProjectRoot(), file);
  return rel.startsWith('..') || path.isAbsolute(rel) ? file : rel.split(path.sep).join('/');
}

function keyPath(parts: readonly PropertyKey[]): string {
  let out = '';
  for (const p of parts) {
    if (typeof p === 'number') out += `[${p}]`;
    else if (typeof p === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(p)) out += out ? `.${p}` : p;
    else out += `[${JSON.stringify(String(p))}]`;
  }
  return out || '(document)';
}

/** Plain objects for string-keyed mappings, Map<number, …> for int-keyed ones (see header). */
export function pythonize(v: unknown, at: PropertyKey[] = []): unknown {
  if (Array.isArray(v)) return v.map((x, i) => pythonize(x, [...at, i]));
  if (!(v instanceof Map)) return v;
  const keys = [...v.keys()];
  if (keys.every((k) => typeof k === 'string')) {
    return Object.fromEntries([...v].map(([k, x]) => [k, pythonize(x, [...at, k as string])]));
  }
  if (keys.every((k) => typeof k === 'number' && Number.isInteger(k))) {
    return new Map([...v].map(([k, x]) => [k, pythonize(x, [...at, k as number])]));
  }
  throw new Error(`${keyPath(at)}: mapping keys must be all strings or all integers`);
}

/** Parse YAML text (1.2 core schema, unique keys) into Python-like JS values. Throws RuleFileError. */
export function parseRuleYaml(text: string, file: string): unknown {
  const name = displayName(file);
  const doc = parseDocument(text, { version: '1.2', schema: 'core', uniqueKeys: true, prettyErrors: true });
  if (doc.errors.length) throw new RuleFileError(name, doc.errors.map((e) => e.message.split('\n')[0]!));
  try {
    return pythonize(doc.toJS({ mapAsMap: true, maxAliasCount: 1000 }));
  } catch (err) {
    throw new RuleFileError(name, [(err as Error).message]);
  }
}

/** Validate parsed YAML against a schema. Throws RuleFileError listing every problem with its key path. */
export function validateRuleData<S extends z.ZodType>(data: unknown, schema: S, file: string): z.output<S> {
  const res = schema.safeParse(data);
  if (res.success) return res.data;
  throw new RuleFileError(
    displayName(file),
    res.error.issues.map((i) => `${keyPath(i.path)}: ${i.message}`),
  );
}

interface CacheEntry {
  mtimeMs: number;
  ctimeMs: number;
  ino: number;
  size: number;
  schema: z.ZodType;
  value: unknown;
}
const cache = new Map<string, CacheEntry>();

/**
 * Read, parse and validate one rule file. The result is deep-frozen and cached per file; it is re-read when the file's
 * mtime, ctime, size or inode changes (Vi edits the YAML while the app runs; ctime and inode also catch an editor that
 * saves by replacing the file, or a restore that puts the old mtime back). `file` is absolute or relative to the
 * project root.
 */
export function loadRuleFile<S extends z.ZodType>(file: string, schema: S): z.output<S> {
  const abs = path.resolve(getProjectRoot(), file);
  let st: fs.Stats;
  try {
    st = fs.statSync(abs);
  } catch (err) {
    throw new RuleFileError(displayName(abs), [`cannot read file (${(err as NodeJS.ErrnoException).code ?? err})`]);
  }
  const hit = cache.get(abs);
  if (hit && hit.schema === schema && hit.mtimeMs === st.mtimeMs && hit.ctimeMs === st.ctimeMs && hit.ino === st.ino && hit.size === st.size) return hit.value as z.output<S>;
  let text: string;
  try {
    text = fs.readFileSync(abs, 'utf8');
  } catch (err) {
    throw new RuleFileError(displayName(abs), [`cannot read file (${(err as NodeJS.ErrnoException).code ?? err})`]);
  }
  const value = deepFreeze(validateRuleData(parseRuleYaml(text, abs), schema, abs));
  cache.set(abs, { mtimeMs: st.mtimeMs, ctimeMs: st.ctimeMs, ino: st.ino, size: st.size, schema, value });
  return value;
}

/** Forget cached files (tests). */
export function clearRuleFileCache(): void {
  cache.clear();
}
