// validateRuleSet on the clean validation model, the shared units (Odoo columns, seasons, bubbles, word lists) and the
// counted info (phase 05): one change per case, one issue per code.
import { describe, expect, it } from 'vitest';
import { ODOO_COMPONENT_FIELDS } from '@/lib/domain/odoo-product';
import { REQUIRED_ODOO_FIELDS } from '@/lib/rules/standard/validate-shared-units';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { baseModel, issueLine, pt, validateEdited, type EditableModel } from './validation-base-fixture';

type Edit = (m: EditableModel) => void;
const columns = (m: EditableModel) => m.data.shared['odoo-columns'].columns;
const withoutColumn = (m: EditableModel, field: string) => (m.data.shared['odoo-columns'].columns = columns(m).filter((c) => c.field !== field));
const occasions = (m: EditableModel) => m.data.shared.seasons.occasions;
const children = (m: EditableModel) => m.data.shared['collection-children'].parents[0]!.children!;

describe('validateRuleSet: shared units', () => {
  it.each<[string, Edit, string[]]>([
    ['no column for record_id', (m) => withoutColumn(m, 'record_id'), [
      'error ODOO_COLUMN_REQUIRED_MISSING shared/odoo-columns › columns: no column for record_id: the Odoo load cannot read the export',
    ]],
    ['no column for a bundle component field', (m) => withoutColumn(m, 'bundle_component_qty'), [
      'error ODOO_COLUMN_REQUIRED_MISSING shared/odoo-columns › columns: no column for bundle_component_qty: the Odoo load cannot read the export',
    ]],
    ['no column for sku', (m) => withoutColumn(m, 'sku'), [
      'warning ODOO_COLUMN_FIELD_MISSING shared/odoo-columns › columns: no column for sku: every Odoo row is skipped ("Product without SKU skipped")',
    ]],
    ['no column for another record field', (m) => withoutColumn(m, 'tags'), [
      'warning ODOO_COLUMN_FIELD_MISSING shared/odoo-columns › columns: no column for tags: tags is always empty',
    ]],
    ['a field listed twice', (m) => columns(m).push({ field: 'sku', header: 'sku2' }), [
      'error ODOO_COLUMN_DUPLICATE_FIELD shared/odoo-columns › columns[25].field: "sku" is listed twice',
    ]],
    ['two fields reading one header', (m) => columns(m).push({ field: 'barcode', header: 'default_code' }), [
      'warning ODOO_COLUMN_DUPLICATE_HEADER shared/odoo-columns › columns[field=barcode].header: header "default_code" is also read by sku (columns[field=sku])',
    ]],
    ['an occasion twice', (m) => occasions(m).push({ occasion: 'Kwanzaa' }), [
      'error SEASON_DUPLICATE_OCCASION shared/seasons › occasions[3].occasion: "Kwanzaa" is listed twice',
    ]],
    ['a fixed day the calendar cannot read', (m) => (occasions(m)[0]!.fixed = '13-01'), [
      'warning SEASON_DATE_RULE_INVALID shared/seasons › occasions[occasion=Christmas].fixed: "13-01" is not a date the calendar reads (bad month number): the occasion gets no date from it',
    ]],
    ['a range the calendar cannot read', (m) => (occasions(m)[1]!.range = ['12-26', 'jan-01']), [
      'warning SEASON_DATE_RULE_INVALID shared/seasons › occasions[occasion=Kwanzaa].range: ["12-26","jan-01"] is not a date the calendar reads (invalid literal for int() with base 10: \'jan\'): the occasion gets no date from it',
    ]],
    ['a rule the calendar cannot read', (m) => (occasions(m)[2]!.rule = '2nd sun maybe'), [
      'warning SEASON_DATE_RULE_INVALID shared/seasons › occasions[occasion=Mother’s Day].rule: "2nd sun maybe" is not a date the calendar reads (Unknown date rule: \'2nd sun maybe\'): the occasion gets no date from it',
    ]],
    ['an occasion that is also excluded', (m) => m.data.shared.seasons.excluded!.push('Christmas'), [
      'warning SEASON_OCCASION_ALSO_EXCLUDED shared/seasons › excluded[=Christmas]: "Christmas" is also an occasion (occasions[occasion=Christmas])',
    ]],
    ['a parent twice', (m) => m.data.shared['collection-children'].parents.push({ parent: 'pop-up-christmas-cards', children: null }), [
      'error CHILDREN_DUPLICATE_PARENT shared/collection-children › parents[1].parent: "pop-up-christmas-cards" is listed twice',
    ]],
    ['a bubble twice under one parent, in another case', (m) => children(m).push({ handle: 'Funny-Christmas-Cards', label: 'Funny' }), [
      'error CHILDREN_DUPLICATE_HANDLE shared/collection-children › parents[parent=pop-up-christmas-cards].children[handle=Funny-Christmas-Cards].handle: bubble "funny-christmas-cards" is listed twice under "pop-up-christmas-cards" (handles are compared in lower case)',
    ]],
    ['a word twice, once with a decision', (m) => m.data.shared.spelling.brand_words!.push({ value: 'Lovepop', decision: { decided_by: 'Vi', source: 'chat' } }), [
      'warning DUPLICATE_LIST_VALUE shared/spelling › brand_words[2]: "Lovepop" is listed twice',
    ]],
    ['a title pattern twice in one product type', (m) => (pt(m.data, 'Wreaths').name = { patterns: ['{name} Wreath', '{name} Wreath'] }), [
      'warning DUPLICATE_LIST_VALUE product-types/wreaths › name.patterns[1]: "{name} Wreath" is listed twice',
    ]],
  ])('%s', (_name, edit, want) => expect(validateEdited(edit)).toEqual(want));

  it('a one-day range is not a repeated word', () => {
    expect(validateEdited((m) => (occasions(m)[1]!.range = ['12-26', '12-26']))).toEqual([]);
  });

  it('only the date field the calendar reads is checked: the first of fixed, range, rule', () => {
    expect(validateEdited((m) => (occasions(m)[0]!.rule = 'not a rule'))).toEqual([]);
    expect(validateEdited((m) => Object.assign(occasions(m)[0]!, { fixed: '00-25', range: ['bad', 'bad'] }))).toEqual([
      'warning SEASON_DATE_RULE_INVALID shared/seasons › occasions[occasion=Christmas].fixed: "00-25" is not a date the calendar reads (bad month number): the occasion gets no date from it',
    ]);
  });
});

describe('REQUIRED_ODOO_FIELDS (the list the Odoo columns form marks as required)', () => {
  it('is record_id and the bundle component fields, and the validator blocks exactly those when their column is gone', () => {
    expect(REQUIRED_ODOO_FIELDS).toEqual(['record_id', ...ODOO_COMPONENT_FIELDS]);
    for (const field of REQUIRED_ODOO_FIELDS) {
      const lines = validateEdited((m) => withoutColumn(m, field));
      expect(lines, field).toHaveLength(1);
      expect(lines[0], field).toMatch(/^error ODOO_COLUMN_REQUIRED_MISSING /);
    }
  });
});

describe('validateRuleSet: counted info', () => {
  const info = (m: EditableModel, code: string) => validateRuleSet(m).filter((i) => i.code === code).map(issueLine);

  it('NULL_PRICE_UNCONFIRMED: one per unconfirmed price, at the price', () => {
    const m = baseModel();
    expect(info(m, 'NULL_PRICE_UNCONFIRMED')).toEqual([]);
    pt(m.data, 'Wreaths').price = { method: 'wreath_age', variants: { new: { non_license: 19, license: 'unknown' }, old: { non_license: 'unknown', license: 'not-sold' } } };
    expect(info(m, 'NULL_PRICE_UNCONFIRMED')).toEqual([
      'info NULL_PRICE_UNCONFIRMED product-types/wreaths › price.variants.new.license: price not confirmed yet (unknown): the checks give NO_REFERENCE',
      'info NULL_PRICE_UNCONFIRMED product-types/wreaths › price.variants.old.non_license: price not confirmed yet (unknown): the checks give NO_REFERENCE',
    ]);
  });

  it('RULE_WITHOUT_DECISION: one per unit and per list entry without a decision', () => {
    const m = baseModel();
    const bloomsLines = (lines: string[]) => lines.filter((l) => l.includes('product-types/little-blooms'));
    expect(bloomsLines(info(m, 'RULE_WITHOUT_DECISION'))).toEqual([
      'info RULE_WITHOUT_DECISION product-types/little-blooms: no decision recorded',
      'info RULE_WITHOUT_DECISION product-types/little-blooms › price.fixed_by_pack_size[size=5]: no decision recorded',
    ]);
    const decision = { decided_by: 'Vi', source: 'chat' };
    const blooms = pt(m.data, 'Little Blooms');
    blooms.decision = decision;
    (blooms.price as { fixed_by_pack_size: { decision?: object }[] }).fixed_by_pack_size[0]!.decision = decision;
    expect(bloomsLines(info(m, 'RULE_WITHOUT_DECISION'))).toEqual([]);
  });
});
