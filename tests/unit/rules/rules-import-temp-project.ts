// Throw-away project folders for the importer, sync and ensureRulesCurrent tests: a project root holding copies of the
// 9 Python copies, rules-sync/annotations.yaml and the pinned hashes, and a fake Python tool folder (data/rules,
// config) with the same 9 files. Tests edit these, never the checkout. Removed after each test (write permission is
// given back first, for the never-writes-Python test that makes its folder read-only).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';
import { ANNOTATIONS_FILE, PYTHON_COPY_FILES, pythonOriginalPath } from '@/lib/rules/import/read-python-copies';
import { COPIED_HASHES_FILE } from '@/scripts/rules-sync/copy-python-rule-files';

const CHECKOUT = process.cwd();

function copyInto(dir: string, files: readonly string[], to: (rel: string) => string = (rel) => rel): void {
  for (const rel of files) {
    const dest = path.join(dir, to(rel));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(CHECKOUT, rel), dest);
  }
}

function makeWritable(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) fs.chmodSync(path.join(entry.parentPath, entry.name), 0o755);
  fs.chmodSync(dir, 0o755);
}

export function useTempRulesProject() {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) {
      makeWritable(d);
      fs.rmSync(d, { recursive: true, force: true });
    }
  });
  const newDir = (prefix: string) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    dirs.push(d);
    return d;
  };
  return {
    /** A project root: the 9 copies, the annotations and the pinned hashes of this checkout. */
    project(): string {
      const d = newDir('pdp-rules-project-');
      copyInto(d, [...PYTHON_COPY_FILES, ANNOTATIONS_FILE, COPIED_HASHES_FILE]);
      return d;
    },
    /** A fake Python tool folder with the same 9 files at their Python paths. */
    python(): string {
      const d = newDir('pdp-rules-python-');
      copyInto(d, PYTHON_COPY_FILES, pythonOriginalPath);
      return d;
    },
  };
}

/** Replace `find` (must occur) in a file; returns nothing, throws when the text is not there. */
export function editFile(file: string, find: string, replace: string): void {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(find)) throw new Error(`${file}: text to replace not found: ${find}`);
  fs.writeFileSync(file, text.replace(find, replace));
}
