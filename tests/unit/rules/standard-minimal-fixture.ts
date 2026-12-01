// Loads tests/fixtures/rules-standard/minimal (the standard model written as YAML for reading; it is stored as JSON
// rows later, phase 03). Fresh objects on every call, so a test may change its copy.

import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { formatIssue } from '@/lib/rules/rule-issue';
import { parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';

export const MINIMAL_DIR = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'rules-standard', 'minimal');
/** The same rules in the old file format, read with the old loaders. */
export const MINIMAL_EXPECTED_DIR = path.join(MINIMAL_DIR, 'expected-legacy');

const readYaml = (file: string): unknown => parse(fs.readFileSync(path.join(MINIMAL_DIR, file), 'utf8'), { version: '1.2', schema: 'core' });

export function minimalModelInput(): { productTypes: unknown; shared: unknown } {
  return { productTypes: readYaml('product-types.yaml'), shared: readYaml('shared.yaml') };
}

export function minimalModel(): StandardRuleData {
  const res = parseStandardRuleData(minimalModelInput());
  if ('issues' in res) throw new Error(res.issues.map(formatIssue).join('\n'));
  return res.value;
}
