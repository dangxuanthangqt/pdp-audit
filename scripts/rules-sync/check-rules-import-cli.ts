// npm run rules:check [-- --warnings]: see check-rules-import.ts.

import { getProjectRoot } from '@/lib/db/paths';
import { checkRulesImport } from './check-rules-import';
import { parseCliFlags } from './parse-cli-flags';

const WARNINGS_FLAG = '--warnings';
const flags = parseCliFlags(process.argv.slice(2), { switches: [WARNINGS_FLAG] });
if (!flags) {
  console.error(`usage: npm run rules:check [-- ${WARNINGS_FLAG}]`);
  process.exitCode = 2;
} else {
  const out = checkRulesImport(getProjectRoot(), { warnings: flags.switches.has(WARNINGS_FLAG) });
  (out.code === 0 ? console.log : console.error)(out.lines.join('\n'));
  process.exitCode = out.code;
}
