// What decides whether the database must import the rules again (until the cutover):
//   sourceRef   sha256 over the 9 Python copies (file name + sha256 of its bytes, in a fixed order): written to the
//               change set's `source_ref`, so the history says which Python state a sync came from;
//   fingerprint sha256 over sourceRef + rules-sync/annotations.yaml + IMPORTER_VERSION + the current schema version of
//               every unit kind: kept in `meta.rules_import_fingerprint`. Editing an annotation, bumping the importer or
//               a unit schema changes it too, so the rules the app runs are always what the current importer makes of
//               the current files.
// Reads the files only (cheap: 10 small files); throws when one cannot be read.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { CURRENT_SCHEMA_VERSION } from '../schema-upgrades/rule-schema-versions';
import { IMPORTER_VERSION } from './importer-version';
import { ANNOTATIONS_FILE, PYTHON_COPY_FILES } from './read-python-copies';

const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');
const fileLines = (root: string, files: readonly string[]) => files.map((rel) => `${rel} ${sha256(fs.readFileSync(path.join(root, rel)))}\n`).join('');

export interface RulesImportInputs {
  sourceRef: string;
  fingerprint: string;
}

export function rulesImportInputs(root: string): RulesImportInputs {
  const sourceRef = sha256(fileLines(root, PYTHON_COPY_FILES));
  const versions = `importer ${IMPORTER_VERSION}\nschemas ${JSON.stringify(CURRENT_SCHEMA_VERSION)}\n`;
  const fingerprint = sha256(`copies ${sourceRef}\n${fileLines(root, [ANNOTATIONS_FILE])}${versions}`);
  return { sourceRef, fingerprint };
}
