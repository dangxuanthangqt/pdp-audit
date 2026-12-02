// The round trips that prove one format serves every way in: export → import of the same rules changes nothing (no
// draft, no change set, no backup); an edited export imports and exports back as the edited file (header apart);
// the seed in an empty database exports back to the seed byte for byte.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { ensureRulesSeeded } from '@/lib/rules/import/ensure-rules-seeded';
import { RULES_SEED_FILE } from '@/lib/rules/import/rules-seed';
import { writeRuleFile } from '@/lib/rules/rule-file/write-rule-file';
import { useTempDb } from '../db/helpers/temp-db';
import { deps, exportedText, seededDb, sets, storedModel } from './rule-drafts-fixtures';
import { entryOf, realFileJson } from './rules-edit-fixtures';

const header = (text: string) => ({ ...(JSON.parse(text) as Record<string, unknown>), exported_at: 'x', rules_version: 0 });

describe('rule file round trips', () => {
  const temp = useTempDb();

  it('export → import of the same rules: nothing changes (no draft, no change set, no backup)', () => {
    const h = seededDb(temp);
    const out = createRuleDraft(h, { change: { kind: 'file', text: exportedText(h), fileName: 'now.json' }, kind: 'import', actor: 'Vi' }, deps);
    expect(out).toMatchObject({ draftId: null, canApply: true, nothingChanged: true, diff: [] });
    expect(sets(h)).toHaveLength(1);
    expect(fs.existsSync(path.join(path.dirname(h.file), 'backups'))).toBe(false);
  });

  it('an edited full file imports and the database exports back as that file', () => {
    const h = seededDb(temp);
    const file = realFileJson();
    entryOf(file, 'product-types/lovepop-card'); // exists
    file.units.find((u) => u.unit === 'product-types/lovepop-card')!.value.group = 'floral';
    const text = `${JSON.stringify(file, null, 2)}\n`;
    const out = createRuleDraft(h, { change: { kind: 'file', text, fileName: 'edited.json' }, kind: 'import', actor: 'Vi' }, deps);
    expect(out.diff).toHaveLength(1);
    applyRuleDraft(h, out.draftId!, 'edited', deps);
    expect(header(exportedText(h))).toEqual(header(text));
  });

  it('an empty database is filled from the seed, and what it exports is the seed byte for byte', () => {
    const h = temp.open(path.join(temp.newDir(), 'pdp-audit.db'));
    expect(ensureRulesSeeded(h).status).toBe('seeded');
    const seed = fs.readFileSync(RULES_SEED_FILE, 'utf8');
    const seedHeader = JSON.parse(seed) as { exported_at: string; rules_version: number };
    const text = writeRuleFile(storedModel(h), { scope: 'full', rulesVersion: seedHeader.rules_version, exportedAt: seedHeader.exported_at });
    expect(text).toBe(seed);
    expect(createRuleDraft(h, { change: { kind: 'file', text: seed, fileName: 'rules-seed.json' }, kind: 'import', actor: 'Vi' }, deps)).toMatchObject({ draftId: null, nothingChanged: true });
  });
});
