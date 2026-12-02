// GET /api/rules/export → the rules the app runs on as the one interchange file (scope full, the same bytes as
// `npm run rules:export`), as a download named pdp-audit-rules-<rules_version>-<date>.json.

import { getDbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { formatIssue } from '@/lib/rules/rule-issue';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { HttpError } from '@/lib/jobs/request-guards';
import { handle } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/rules/export', () => {
  const h = getDbHandle();
  ensureRulesOnce(h);
  const snapshot = createDatabaseRuleSource(h).load();
  if (!snapshot.data) {
    const errors = snapshot.issues.filter((i) => i.severity === 'error').map(formatIssue);
    throw new HttpError(409, `The stored rules cannot be exported:\n${errors.join('\n')}`);
  }
  const exportedAt = nowIso();
  const text = writeRuleFile(snapshot.data, { scope: 'full', rulesVersion: Number(snapshot.version), exportedAt });
  return new Response(text, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="pdp-audit-rules-${snapshot.version}-${exportedAt.slice(0, 10)}.json"`,
      'cache-control': 'no-store',
    },
  });
});
