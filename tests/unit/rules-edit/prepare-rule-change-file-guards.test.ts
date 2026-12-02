// prepareRuleChange on hostile or odd files (review of phase 01): nesting deep enough to overflow a recursive walk is
// refused as "too deep" (never a RangeError, and the result stays serialisable), a UTF-8 BOM is ignored, Zod's detail
// survives JSON (the shape phase 02 stores in a draft), the severities are the app's, and a unit listed twice points at
// the repeat.
import { describe, expect, it } from 'vitest';
import { issueLocation } from '@/lib/rules/edit/issue-location';
import { issueSentenceKey } from '@/lib/rules/edit/issue-sentence-keys';
import { prepareRuleChange, type PreparedRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { RULE_FILE_INVALID } from '@/lib/rules/rule-file/rule-file-format';
import { UNIT_SCHEMA_INVALID } from '@/lib/rules/rule-issue';
import { ISSUE_SEVERITY, RULES_SOURCE_OF_TRUTH } from '@/lib/rules/standard/issue-severity';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { entryOf, partialFile, realCatalog, realFileJson, realFileText, realModel, realRuleSet } from './rules-edit-fixtures';

const fromFile = (text: string): PreparedRuleChange => prepareRuleChange(realRuleSet(), { kind: 'file', text, fileName: 'rules.json' });
const DEEP = `${'['.repeat(100_000)}${']'.repeat(100_000)}`;
const lines = (issues: readonly { code: string; unit: string; severity: string }[]) => issues.map((i) => `${i.severity} ${i.code} ${i.unit}`).sort();

describe('prepareRuleChange: hostile and odd files', () => {
  it('100,000 nested lists inside a unit value: refused as too deep, no RangeError, result serialisable', () => {
    const res = fromFile(partialFile([entryOf(realFileJson(), 'product-types/lovepop-card')]).replace('"configuration":', `"deep":${DEEP},"configuration":`));
    expect(res.canApply).toBe(false);
    expect(res.blocking.map((i) => [i.code, i.unit])).toEqual([[RULE_FILE_INVALID, 'product-types/lovepop-card']]);
    expect(issueSentenceKey(res.blocking[0]!).key).toBe('ruleIssues.guard.tooDeep');
    expect(() => JSON.stringify(res)).not.toThrow();
  });

  it('100,000 nested lists at the top level of the file: refused as too deep, about the file itself', () => {
    const res = fromFile(realFileText().replace('{\n', `{\n  "deep": ${DEEP},\n`));
    expect(res.blocking.map((i) => [i.code, i.unit])).toEqual([[RULE_FILE_INVALID, 'rules']]);
    expect([res.candidate, res.canApply]).toEqual([null, false]);
    expect(() => JSON.stringify(res)).not.toThrow();
  });

  it('a UTF-8 BOM before the JSON is ignored', () => {
    const res = fromFile(`﻿${realFileText()}`);
    expect([res.blocking, res.diff, res.canApply]).toEqual([[], [], true]);
  });

  it('detail survives JSON on every schema issue (the shape a stored draft keeps)', () => {
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    Object.assign(card.value, { group: 'cards', audited: 'yes', colour: 1 });
    const blocking = JSON.parse(JSON.stringify(fromFile(partialFile([card])).blocking)) as { code: string; detail?: unknown }[];
    const schemaIssues = blocking.filter((i) => i.code === UNIT_SCHEMA_INVALID);
    expect(schemaIssues.length).toBe(3);
    for (const i of schemaIssues) expect(i.detail).toMatchObject({ zodCode: expect.any(String) });
  });

  it('severities are those of the app as source of the rules (= validateRuleSet defaults once phase 09 switches)', () => {
    const pack = entryOf(realFileJson(), 'product-types/lovepop-card-pack');
    const packs = (pack.value.price as { packs: { size: number; subtype?: string }[] }).packs;
    packs.push({ ...packs[0]!, subtype: 'light_up' }); // size 3 again: the earlier size-3 pack (no subtype) always wins → PACK_KEY_OVERLAP
    const res = fromFile(partialFile([pack]));
    const app = validateRuleSet({ catalog: realCatalog(), data: res.candidate! }, { sourceOfTruth: 'app' }).filter((i) => i.severity !== 'info');
    expect(lines([...res.blocking, ...res.warnings])).toEqual(lines(app));
    expect(res.blocking.map((i) => i.code)).toContain('PACK_KEY_OVERLAP');
    const defaults = validateRuleSet({ catalog: realCatalog(), data: res.candidate! }).filter((i) => i.severity !== 'info');
    if (RULES_SOURCE_OF_TRUTH === 'app') expect(lines(defaults)).toEqual(lines(app));
    else {
      const differ = defaults.filter((d, i) => d.severity !== app[i]!.severity).map((d) => d.code);
      const stricter = Object.entries(ISSUE_SEVERITY).filter(([, r]) => r.untilCutover !== r.afterCutover).map(([c]) => c);
      expect(differ.length).toBeGreaterThan(0);
      for (const code of differ) expect(stricter).toContain(code);
    }
  });

  it('a unit listed twice: the file pointer is the repeat, not the first entry', () => {
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    const res = fromFile(partialFile([entryOf(realFileJson(), 'shared/thresholds'), card, card]));
    expect(res.blocking).toHaveLength(1);
    expect(issueLocation(res.blocking[0]!, res.file!.units).filePointer).toBe('units[2].value');
  });

  it('the real model is untouched by any of this', () => {
    expect(realModel().productTypes).toHaveLength(72);
  });
});
