// GET /api/rules/schema → the JSON Schema (2020-12) of the rules file, generated from the unit schemas themselves
// (lib/rules/edit/rule-file-json-schema.ts); an editor can validate a file against it. No database is read.

import { ruleFileJsonSchema } from '@/lib/rules/edit/rule-file-json-schema';
import { handle } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/rules/schema', () =>
  new Response(JSON.stringify(ruleFileJsonSchema(), null, 2), { headers: { 'content-type': 'application/schema+json; charset=utf-8', 'cache-control': 'no-store' } }),
);
