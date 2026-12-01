// A manual bubble list read from a YAML file the caller names (Python `apply_manual_children(conn, path)`; the ported
// tests point it at their own file). Same format and checks as the Python config/collection_children.yaml: parent
// handle → bubbles in page order. A missing file is no list at all (null), as in Python. The app itself never names a
// file: its lists are the rule unit shared/collection-children in the database (loadCollectionChildren).

import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from '@/lib/db/paths';
import { loadRuleFile } from '@/lib/rules/load-rule-file';
import type { CollectionChildren } from '@/lib/rules/rule-sets';
import { CollectionChildrenFile } from '@/lib/rules/schemas-config';

/** `file`: absolute or relative to the project root. Throws RuleFileError for a file that is there but invalid. */
export function readManualChildrenFile(file: string): CollectionChildren | null {
  const abs = path.resolve(getProjectRoot(), file);
  return fs.existsSync(abs) ? loadRuleFile(abs, CollectionChildrenFile) : null;
}
