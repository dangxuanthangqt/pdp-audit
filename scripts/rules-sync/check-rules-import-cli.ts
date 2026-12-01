// npm run rules:check: see check-rules-import.ts.

import { getProjectRoot } from '@/lib/db/paths';
import { checkRulesImport } from './check-rules-import';

const out = checkRulesImport(getProjectRoot());
(out.code === 0 ? console.log : console.error)(out.lines.join('\n'));
process.exitCode = out.code;
