// The example rules files (public/rule-examples, phase 09) are a contract kept true by the real pipeline: each valid file
// is prepared on the real rules (prepareRuleChange, as the import screen does) and may only ADD `Example …` profiles (no
// shared group, never a real profile: importing an example must not touch real seasons / Odoo columns); each mistake file
// must fail with the exact code, place and sentence listed in errors/expected.json; and the folder holds no file the
// lists do not name. A schema change that forgets an example turns this red.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MISTAKE_GROUPS } from '@/components/features/guide-rule-file/mistake-groups';
import { EXAMPLES_DIR, readExpectedMistakes, VALID_EXAMPLES } from '@/components/features/guide-rule-file/rule-examples';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { issueSentenceKey } from '@/lib/rules/edit/issue-sentence-keys';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { useTempDb } from '../db/helpers/temp-db';
import { deps, seededDb, storedModel } from './rule-drafts-fixtures';
import { realFileText, realRuleSet } from './rules-edit-fixtures';

const textOf = (...parts: string[]) => fs.readFileSync(path.join(EXAMPLES_DIR, ...parts), 'utf8');
const prepare = (text: string, fileName: string) => prepareRuleChange(realRuleSet(), { kind: 'file', text, fileName });
/** The JSON parser's own words depend on the engine and the file: the app prints them, the guide shows "(…)". */
const stable = (line: string) => line.replace(/^(rules: not JSON \().*(\)$)/s, '$1…$2');
const spot = (i: Pick<RuleIssue, 'code' | 'unit' | 'path'>) => `${i.code} ${i.unit} ${i.path}`;

/** The two warnings the real rules already carry: every file is checked as a whole set, so every file shows them. */
const BASELINE_WARNINGS = prepare(realFileText(), 'real.json').warnings.map(spot).sort();

describe('the valid example files', () => {
  it.each(VALID_EXAMPLES)('%s: no blocking issue, only `Example …` profiles added, no new warning', (name) => {
    const result = prepare(textOf(`${name}.json`), `${name}.json`);
    expect(result.blocking.map((i) => formatIssue(i))).toEqual([]);
    expect(result.canApply).toBe(true);
    expect(result.diff.length).toBeGreaterThan(0);
    for (const change of result.diff) {
      expect(change.change, change.unit).toBe('added');
      expect(change.unit.startsWith('product-types/example-'), change.unit).toBe(true);
    }
    expect(result.warnings.map(spot).sort()).toEqual(BASELINE_WARNINGS);
  });

  it.each(VALID_EXAMPLES)('%s: a partial file with no shared group (an import can never replace real seasons or Odoo columns)', (name) => {
    const file = JSON.parse(textOf(`${name}.json`)) as { scope: string; units: { unit: string; kind: string }[] };
    expect(file.scope).toBe('partial');
    expect(file.units.length).toBeGreaterThan(0);
    for (const u of file.units) {
      expect(u.kind, u.unit).toBe('product-type');
      expect(u.unit.startsWith('product-types/example-'), u.unit).toBe(true);
    }
  });

  it('every-kind covers the 8 price methods, a not-audited profile and all three name sources', () => {
    const file = JSON.parse(textOf('every-kind.json')) as { units: { value: { audited: boolean; price?: { method: string }; name?: Record<string, unknown> } }[] };
    const values = file.units.map((u) => u.value);
    expect(new Set(values.flatMap((v) => (v.price ? [v.price.method] : []))).size).toBe(8);
    expect(values.some((v) => !v.audited)).toBe(true);
    for (const source of ['patterns', 'pattern_set', 'rule']) expect(values.some((v) => v.name && source in v.name), source).toBe(true);
  });

  const temp = useTempDb();
  it('every-kind is really importable: one change set adds its profiles and leaves every real profile as it was', () => {
    const h = seededDb(temp);
    const before = storedModel(h);
    const text = textOf('every-kind.json');
    const created = createRuleDraft(h, { change: { kind: 'file', text, fileName: 'every-kind.json' }, kind: 'import', actor: 'Example tester' }, deps);
    expect(created.draftId).not.toBeNull();
    applyRuleDraft(h, created.draftId!, 'example import test', deps);
    const after = storedModel(h);
    const added = after.productTypes.filter((p) => !before.productTypes.some((b) => b.configuration === p.configuration));
    const exampleCount = (JSON.parse(text) as { units: unknown[] }).units.length;
    expect(added).toHaveLength(exampleCount);
    expect(added.every((p) => p.configuration.startsWith('Example '))).toBe(true);
    expect(after.productTypes).toHaveLength(before.productTypes.length + exampleCount);
    expect(after.shared).toEqual(before.shared);
    for (const real of before.productTypes) expect(after.productTypes.find((p) => p.configuration === real.configuration)).toEqual(real);
  });
});

describe('the mistake example files', () => {
  const expected = readExpectedMistakes();

  it('the guide groups every one of them, once', () => {
    expect(MISTAKE_GROUPS.flatMap((g) => g.names).sort()).toEqual(Object.keys(expected).sort());
  });

  it.each(Object.keys(expected))('%s: refused with exactly the code, place, sentence and technical line listed', (name) => {
    const result = prepare(textOf('errors', `${name}.json`), `${name}.json`);
    expect(result.canApply).toBe(false);
    const found = result.blocking
      .map((i) => {
        const sentence = issueSentenceKey(i);
        return { code: i.code, unit: i.unit, path: i.path, sentenceKey: sentence.key, params: sentence.params, technical: stable(formatIssue(i)) };
      })
      .sort((a, b) => spot(a).localeCompare(spot(b)));
    const wanted = [...expected[name]!].sort((a, b) => spot(a).localeCompare(spot(b)));
    expect(found).toEqual(wanted);
  });

  it('no orphan file, no entry without a file', () => {
    const folder = fs.readdirSync(EXAMPLES_DIR).sort();
    expect(folder).toEqual(['errors', ...VALID_EXAMPLES.map((n) => `${n}.json`)].sort());
    const errors = fs.readdirSync(path.join(EXAMPLES_DIR, 'errors')).sort();
    expect(errors).toEqual(['expected.json', ...Object.keys(expected).map((n) => `${n}.json`)].sort());
  });

  it('every file is kebab-case and the mistake files hold no shared-group replacement but the one that teaches the Odoo columns', () => {
    for (const name of [...VALID_EXAMPLES, ...Object.keys(expected)]) expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const name of Object.keys(expected)) {
      if (name === 'not-a-json-file') continue;
      const file = JSON.parse(textOf('errors', `${name}.json`)) as { units: { unit: string }[] };
      const shared = file.units.filter((u) => u.unit.startsWith('shared/')).map((u) => u.unit);
      expect(shared, name).toEqual(name === 'odoo-columns-without-record-id' ? ['shared/odoo-columns'] : []);
    }
  });
});
