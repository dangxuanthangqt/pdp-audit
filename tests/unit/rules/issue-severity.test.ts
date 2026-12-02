// What blocks (phase 05, cutover phase 09): the severity table, the 3 warnings that block once the app is the source of
// the rules (RULES_SOURCE_OF_TRUTH 'app' since the cutover; SKIP_LIST_MISMATCH is gone: the skip list is derived from the
// rules), and that a blocking issue of one unit never lands on the units the Odoo load, the season pages and the catalog
// job need on their own.
import { describe, expect, it } from 'vitest';
import * as codes from '@/lib/rules/rule-issue';
import {
  blocksJob,
  ISSUE_SEVERITY,
  isBlockingIssue,
  issueSeverity,
  RULES_SOURCE_OF_TRUTH,
  UNITS_BY_JOB,
  withSeverity,
} from '@/lib/rules/standard/issue-severity';
import type { PackEntry } from '@/lib/rules/standard/schemas-product-type-price';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { baseModel, pt, validateEdited, type EditableModel } from './validation-base-fixture';

const GROUP_2 = ['ODOO_COLUMN_DUPLICATE_HEADER', 'PACK_KEY_OVERLAP', 'CARD_BOUQUET_DUPLICATE'];

/** One change per group-2 code (each gives exactly that code). */
const group2Edits: [string, (m: EditableModel) => void][] = [
  ['ODOO_COLUMN_DUPLICATE_HEADER', (m) => m.data.shared['odoo-columns'].columns.push({ field: 'barcode', header: 'id' })],
  ['PACK_KEY_OVERLAP', (m) => (pt(m.data, 'Lovepop Card Pack').price as { packs: PackEntry[] }).packs.push({ name: 'x', size: 3, non_license: 1, license: 1 })],
  ['CARD_BOUQUET_DUPLICATE', (m) => {
    const b = pt(m.data, 'Bouquet & Card Bundle').price as { card_bouquet_bundles: object[] };
    b.card_bouquet_bundles.push({ name: 'x', card: 'lovepop', bouquet: 'bouquet', non_license: 1, license: 1 });
  }],
];

describe('issue severity table', () => {
  it('since the cutover (phase 09) the app is the source of the rules', () => expect(RULES_SOURCE_OF_TRUTH).toBe('app'));

  it('with the app as the source, the group-2 codes block by default (no source passed)', () => {
    expect(GROUP_2.map((code) => issueSeverity(code as keyof typeof ISSUE_SEVERITY))).toEqual(['error', 'error', 'error']);
    expect(Object.hasOwn(ISSUE_SEVERITY, 'SKIP_LIST_MISMATCH')).toBe(false);
  });

  it('has a row for exactly the codes of rule-issue.ts, the catalog file and coverage codes aside (validateCatalog\'s own)', () => {
    const catalogCodes = new Set<unknown>([codes.CATALOG_FILE_INVALID, codes.CATALOG_DUPLICATE_ID, codes.CATALOG_DUPLICATE_ORDER, codes.CATALOG_ITEM_UNCOVERED, codes.CATALOG_APPLIES_TO_UNCOVERED]);
    const ruleCodes = Object.entries(codes).filter(([name, v]) => name === v && !catalogCodes.has(v)).map(([name]) => name);
    expect(Object.keys(ISSUE_SEVERITY).sort()).toEqual(ruleCodes.sort());
  });

  it('until the cutover the group-2 codes do not block; after it exactly they become blocking', () => {
    const changed = Object.entries(ISSUE_SEVERITY).filter(([, row]) => row.untilCutover !== row.afterCutover);
    expect(changed.map(([code]) => code).sort()).toEqual([...GROUP_2].sort());
    for (const [code, row] of changed) expect([code, row.untilCutover, row.afterCutover]).toEqual([code, 'warning', 'error']);
  });

  it('withSeverity follows the table for the source of truth, leaves unknown codes alone', () => {
    const issue = { severity: 'error', code: 'PACK_KEY_OVERLAP', unit: 'u', path: '', message: 'm' } as const;
    expect(withSeverity(issue, 'python-copies').severity).toBe('warning');
    expect(withSeverity(issue, 'app').severity).toBe('error');
    expect(issueSeverity('NULL_PRICE_UNCONFIRMED', 'app')).toBe('info');
    const other = { ...issue, code: 'CATALOG_DUPLICATE_ID' };
    expect(withSeverity(other, 'python-copies')).toBe(other);
  });
});

describe('validateRuleSet with each group-2 code', () => {
  it.each(group2Edits)('%s: a warning until the cutover, blocking with the app as the source', (code, edit) => {
    const until = validateEdited(edit, 'python-copies');
    const after = validateEdited(edit, 'app');
    expect(until.map((l) => l.split(' ').slice(0, 2).join(' '))).toEqual([`warning ${code}`]);
    expect(after.map((l) => l.split(' ').slice(0, 2).join(' '))).toEqual([`error ${code}`]);
  });
});

describe('a blocking issue stays on its own unit', () => {
  const DATA_LOADING_UNITS = ['shared/odoo-columns', 'shared/seasons', 'shared/collection-children'];
  const blockingUnits = (m: EditableModel, sourceOfTruth?: 'app') =>
    [...new Set(validateRuleSet(m, { sourceOfTruth }).filter(isBlockingIssue).map((i) => i.unit))].sort();

  it('broken product types and naming block only themselves (the Odoo load, seasons and bubbles stay usable)', () => {
    const m = baseModel();
    pt(m.data, 'Wreaths').name = { pattern_set: 'gone' };
    m.data.productTypes.push({ ...pt(m.data, 'Lovepop Card') });
    m.data.shared.naming.trademarks!.push({ word: 'Paperpop', form: 'x' });
    expect(blockingUnits(m)).toEqual(['product-types/lovepop-card', 'product-types/wreaths', 'shared/naming']);
  });

  it('each data-loading unit blocks only itself', () => {
    const m = baseModel();
    m.data.shared['odoo-columns'].columns.shift();
    m.data.shared.seasons.occasions.push({ occasion: 'Kwanzaa' });
    m.data.shared['collection-children'].parents[0]!.children!.push({ handle: 'FUNNY-christmas-cards' });
    expect(blockingUnits(m)).toEqual([...DATA_LOADING_UNITS].sort());
    // Their warnings never block anything, whoever the source is.
    m.data.shared['odoo-columns'].columns = baseModel().data.shared['odoo-columns'].columns.filter((c) => c.field !== 'tags');
    m.data.shared.seasons = baseModel().data.shared.seasons;
    m.data.shared['collection-children'] = baseModel().data.shared['collection-children'];
    m.data.shared.seasons.occasions[0]!.fixed = '99-99';
    expect([blockingUnits(m), blockingUnits(m, 'app')]).toEqual([[], []]);
  });
});

describe('which consumer a blocking issue stops (UNITS_BY_JOB)', () => {
  const DATA_JOBS = ['odoo-load', 'seasons', 'catalog'] as const;

  it('a compiled/retailPrices error stops the checks only, and names the units the file is built from', () => {
    const m = baseModel();
    const lovepop = pt(m.data, 'Lovepop Card').price as { title_variants?: object[] };
    lovepop.title_variants = [{ keyword: '', name: 'Built by hand', prices: { non_license: 1 } }]; // the model refuses it; by hand
    const blocking = validateRuleSet(m).filter(isBlockingIssue);
    expect(blocking.map((i) => [i.code, i.unit, i.path])).toEqual([['COMPILED_SHAPE_INVALID', 'compiled/retailPrices', 'configurations.Lovepop Card.title_variants[0].keyword']]);
    expect(blocking[0]!.related).toEqual(expect.arrayContaining(['shared/title-keywords', 'product-types/lovepop-card']));
    expect(DATA_JOBS.map((job) => blocksJob(blocking[0]!, job))).toEqual([false, false, false]);
    expect(blocksJob(blocking[0]!, 'checks')).toBe(true);
  });

  it('each data unit stops its own consumer, the checks, and nothing else; a warning stops nothing', () => {
    const issue = (unit: string, severity: 'error' | 'warning' = 'error') => ({ unit, severity });
    expect(DATA_JOBS.map((job) => [job, (UNITS_BY_JOB[job] as readonly string[]).filter((u) => DATA_JOBS.some((other) => other !== job && blocksJob(issue(u), other)))])).toEqual(
      DATA_JOBS.map((job) => [job, []]),
    );
    expect(blocksJob(issue('shared/seasons'), 'seasons')).toBe(true);
    expect(blocksJob(issue('shared/seasons', 'warning'), 'seasons')).toBe(false);
    expect(blocksJob(issue('rules'), 'odoo-load')).toBe(false);
    expect(blocksJob(issue('product-types/wreaths'), 'checks')).toBe(true);
  });
});
