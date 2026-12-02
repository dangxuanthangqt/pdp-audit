// prepareRuleChange for a rules file (plan 261202-0025 phase 01): one way in for every source. The file is read
// (format, versions, upgrade, unit schemas), merged into a COPY of the current rules (full: absent product types
// removed; partial: kept), the whole set checked with the repo catalog at the severities after the cutover, and the
// difference returned. All or nothing: one blocking issue and nothing may be applied, but the candidate and the
// difference still come back for review. Real rules, real catalog, real validators: no stand-in model.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange, type PreparedRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { RULE_FILE_FORMAT_TOO_NEW, RULE_FILE_INVALID } from '@/lib/rules/rule-file/rule-file-format';
import { RULE_SCHEMA_TOO_NEW, type RuleIssue } from '@/lib/rules/rule-issue';
import { hasSeverityRow, issueSeverity } from '@/lib/rules/standard/issue-severity';
import { entryOf, partialFile, realFileJson, realFileText, realModel, realRuleSet } from './rules-edit-fixtures';

const fromFile = (text: string): PreparedRuleChange => prepareRuleChange(realRuleSet(), { kind: 'file', text, fileName: 'rules.json' });
const codesOf = (issues: readonly RuleIssue[]) => issues.map((i) => `${i.code} ${i.unit}`);

describe('prepareRuleChange: a file', () => {
  it('the current rules exported: nothing blocks, nothing changes, the candidate is the current model', () => {
    const res = fromFile(realFileText());
    expect(codesOf(res.blocking)).toEqual([]);
    expect(res.diff).toEqual([]);
    expect(res.canApply).toBe(true);
    expect(res.candidate).toStrictEqual(realModel());
    expect(res.file).toMatchObject({ scope: 'full', rulesVersion: 42, fileName: 'rules.json' });
    expect(res.file!.units).toHaveLength(80);
  });

  it('every issue has the severity of the app being the source of the rules', () => {
    const res = fromFile(realFileText());
    for (const i of [...res.blocking, ...res.warnings]) if (hasSeverityRow(i.code)) expect(i.severity, i.code).toBe(issueSeverity(i.code, 'app'));
    expect(codesOf(res.warnings).sort()).toEqual(['NAME_PATTERN_OVERLAP product-types/paperpop-card-pack', 'UNUSED_PACKS product-types/little-blooms']);
  });

  it('partial with one product type changed: only that unit differs', () => {
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    card.value.group = 'floral';
    const res = fromFile(partialFile([card]));
    expect(res.canApply).toBe(true);
    expect(res.candidate!.productTypes).toHaveLength(72);
    expect(res.diff).toEqual([{ unit: 'product-types/lovepop-card', kind: 'product-type', change: 'changed', leaves: [{ path: 'group', old: 'card', new: 'floral' }] }]);
  });

  it('full without one product type: that product type is removed', () => {
    const file = realFileJson();
    const res = fromFile(JSON.stringify({ ...file, units: file.units.filter((u) => u.unit !== 'product-types/wreaths') }));
    expect(res.diff.map((d) => [d.unit, d.change])).toEqual([['product-types/wreaths', 'removed']]);
    expect(res.canApply).toBe(true);
  });

  it('an unknown pattern set blocks, the candidate and the difference still come back', () => {
    const pack = entryOf(realFileJson(), 'product-types/bouquet-pack');
    pack.value.name = { pattern_set: 'no-such-set' };
    const res = fromFile(partialFile([pack]));
    expect(codesOf(res.blocking)).toContain('UNKNOWN_PATTERN_SET product-types/bouquet-pack');
    expect(res.canApply).toBe(false);
    expect(res.candidate).not.toBeNull();
    expect(res.diff.map((d) => d.unit)).toEqual(['product-types/bouquet-pack']);
  });

  it('a shared key a catalog rule names is removed: CATALOG_PARAM_DANGLING on the catalog rule (a warning)', () => {
    const thresholds = entryOf(realFileJson(), 'shared/thresholds');
    delete thresholds.value.min_paragraph_words;
    const res = fromFile(partialFile([thresholds]));
    expect(res.warnings).toContainEqual(expect.objectContaining({ code: 'CATALOG_PARAM_DANGLING', related: ['shared/thresholds'] }));
    expect(res.canApply).toBe(true);
  });

  it('odoo-columns without record_id blocks', () => {
    const cols = entryOf(realFileJson(), 'shared/odoo-columns');
    cols.value.columns = (cols.value.columns as { field: string }[]).filter((c) => c.field !== 'record_id');
    expect(codesOf(fromFile(partialFile([cols])).blocking)).toContain('ODOO_COLUMN_REQUIRED_MISSING shared/odoo-columns');
  });

  it('one configuration listed twice blocks (the file lists one unit twice)', () => {
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    const res = fromFile(partialFile([card, { ...card, value: { ...card.value, configuration: 'Lovepop-Card' } }]));
    expect(codesOf(res.blocking)).toEqual(['RULE_FILE_INVALID product-types/lovepop-card']);
    expect(res.canApply).toBe(false);
  });

  it('a unit newer than the app blocks, the other units still read', () => {
    const t = entryOf(realFileJson(), 'shared/thresholds');
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    card.value.group = 'floral';
    const res = fromFile(partialFile([{ ...t, schema_version: 99 }, card]));
    expect(res.blocking.map((i) => i.code)).toEqual([RULE_SCHEMA_TOO_NEW]);
    expect(res.diff.map((d) => d.unit)).toEqual(['product-types/lovepop-card']);
    expect(res.canApply).toBe(false);
  });

  it('a newer file format, a file that is not JSON: nothing is read, no candidate', () => {
    for (const [text, code] of [[JSON.stringify({ ...realFileJson(), format_version: 2 }), RULE_FILE_FORMAT_TOO_NEW], ['{"format": "pdp-audit-rules", ', RULE_FILE_INVALID]] as const) {
      const res = fromFile(text);
      expect(res.blocking.map((i) => i.code)).toEqual([code]);
      expect([res.candidate, res.diff, res.canApply]).toEqual([null, [], false]);
    }
  });

  it('__proto__ keys: refused in a unit, refused in a map (never silently dropped), the prototype stays clean', () => {
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    const naming = entryOf(realFileJson(), 'shared/naming');
    const cardText = partialFile([card]).replace('"configuration":"Lovepop Card"', '"__proto__":{"polluted":true},"configuration":"Lovepop Card"');
    const namingText = partialFile([naming]).replace('"pattern_sets":{', '"pattern_sets":{"__proto__":{"patterns":["x"]},');
    for (const text of [cardText, namingText]) {
      expect(text).toContain('__proto__');
      const res = fromFile(text);
      expect(res.canApply).toBe(false);
      expect(res.blocking.map((i) => i.message).join()).toMatch(/__proto__/);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).patterns).toBeUndefined();
  });

  it('72 product types are checked in under 300 ms (factor PDP_PERF_FACTOR for a slow machine)', () => {
    const text = realFileText();
    const set = realRuleSet();
    prepareRuleChange(set, { kind: 'file', text, fileName: 'warm-up.json' });
    const runs = [0, 1, 2, 3, 4].map(() => {
      const t = performance.now();
      prepareRuleChange(set, { kind: 'file', text, fileName: 'rules.json' });
      return performance.now() - t;
    });
    const median = runs.sort((a, b) => a - b)[2]!;
    console.info(`prepareRuleChange (full file, 72 product types): median ${median.toFixed(1)} ms of ${runs.map((r) => r.toFixed(1)).join(', ')}`);
    expect(median).toBeLessThan(300 * Number(process.env.PDP_PERF_FACTOR ?? 1));
  });
});
