// Step 1 of `npm run rules:sync`: bring the 9 byte copies in rules/ and config/ in line with the Python tool. The
// Python folder is READ ONLY: it is only ever read here (tests/unit/rules/rules-sync-never-writes-python.test.ts).
// CRLF becomes LF (the copies are LF on every OS, .gitattributes); a copy is written only when its bytes differ, and the
// 9 pinned hashes in tests/unit/rules/copied-files-sha256.json are updated with it (the other entries are kept).

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PYTHON_COPY_FILES, pythonOriginalPath } from '@/lib/rules/import/read-python-copies';

export const COPIED_HASHES_FILE = 'tests/unit/rules/copied-files-sha256.json';

/** Bytes with every CRLF turned into LF (latin1 maps bytes 1:1, so nothing else changes). */
const toLf = (b: Buffer): Buffer => Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

export type CopyPythonResult = { ok: true; changed: string[] } | { ok: false; missing: string[] };

export function copyPythonRuleFiles(projectRoot: string, pythonRoot: string): CopyPythonResult {
  const originals = PYTHON_COPY_FILES.map((rel) => ({ rel, from: path.join(pythonRoot, pythonOriginalPath(rel)) }));
  const missing = originals.filter((o) => !fs.existsSync(o.from)).map((o) => o.from);
  if (missing.length) return { ok: false, missing };
  const hashesFile = path.join(projectRoot, COPIED_HASHES_FILE);
  const pinned = JSON.parse(fs.readFileSync(hashesFile, 'utf8')) as { files: Record<string, string> };
  const changed: string[] = [];
  for (const { rel, from } of originals) {
    const bytes = toLf(fs.readFileSync(from));
    const to = path.join(projectRoot, rel);
    if (!fs.existsSync(to) || !fs.readFileSync(to).equals(bytes)) {
      fs.writeFileSync(to, bytes);
      changed.push(rel);
    }
    pinned.files[rel] = sha256(bytes);
  }
  const text = `${JSON.stringify(pinned, null, 2)}\n`;
  if (text !== fs.readFileSync(hashesFile, 'utf8')) fs.writeFileSync(hashesFile, text);
  return { ok: true, changed };
}
