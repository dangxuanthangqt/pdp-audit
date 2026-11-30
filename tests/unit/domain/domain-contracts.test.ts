import { describe, expect, it } from 'vitest';
import { checkResult, FAIL, isCheckStatus, MANUAL, NO_REFERENCE, PASS, PENDING, SEVERITY, SKIPPED } from '@/lib/checks/model';
import {
  AUTO_CHECK_ITEMS, DESC_ITEMS, IMAGE_ITEM, isCheckItem, ITEM_AREA, ITEM_LABEL, ITEMS, NAME_ITEMS, PRICE_ITEMS, SEASON_ITEM,
} from '@/lib/domain/check-items';
import { NOT_SET_VALUES, ODOO_COMPONENT_FIELDS, ODOO_RECORD_FIELDS } from '@/lib/domain/odoo-product';
import { productKey } from '@/lib/domain/product';
import { isSkippedConfiguration, SKIP_CONFIGURATIONS } from '@/lib/domain/skip-configurations';
import { loadOdooColumns } from '@/lib/rules/rule-sets';

describe('check items (Python price.py / naming.py / content.py / views.py ITEMS)', () => {
  it('has the 17 automatic checks in the Python order, plus the image and season rows', () => {
    expect(PRICE_ITEMS).toEqual(['price', 'price_signals', 'odoo_msrp', 'odoo_retail', 'odoo_compare_at']);
    expect(NAME_ITEMS).toEqual(['name_pattern', 'name_pack_hyphen', 'name_trademark', 'name_format', 'name_spelling',
      'name_recipient', 'name_license', 'name_duplicate', 'name_odoo']);
    expect(DESC_ITEMS).toEqual(['desc_present', 'desc_cover_inside', 'desc_spelling']);
    expect(AUTO_CHECK_ITEMS).toHaveLength(17);
    expect(ITEMS.map(([k]) => k)).toEqual([...AUTO_CHECK_ITEMS, IMAGE_ITEM, SEASON_ITEM]);
  });

  it('labels and areas', () => {
    expect(ITEM_LABEL.odoo_compare_at).toBe('Odoo compare-at');
    expect(ITEM_LABEL.name_trademark).toBe('Name – ™/®');
    expect(ITEM_LABEL.image_desc).toBe('Image vs description');
    expect(ITEM_AREA.desc_spelling).toBe('desc');
    expect(ITEM_AREA.season_gap).toBe('season');
    expect(isCheckItem('price')).toBe(true);
    expect(isCheckItem('nope')).toBe(false);
  });
});

describe('check result model (Python checks/model.py)', () => {
  it('severity worst first and status guard', () => {
    expect(SEVERITY).toEqual([FAIL, MANUAL, NO_REFERENCE, PENDING, PASS, SKIPPED]);
    expect(isCheckStatus('PASS')).toBe(true);
    expect(isCheckStatus('OK')).toBe(false);
  });

  it('CheckResult defaults like the dataclass', () => {
    expect(checkResult('price', PASS)).toEqual({
      check_item: 'price', status: 'PASS', reason: '', site_value: '', rule_text: '', basis: [], detail: {},
    });
    const a = checkResult('price', FAIL, 'x', { basis: ['b'] });
    const b = checkResult('price', FAIL);
    a.detail.k = 1;
    expect(b.detail).toEqual({}); // default_factory: no shared dict
    expect(a.basis).toEqual(['b']);
  });
});

describe('domain constants', () => {
  it('skip configurations (Python odoo_fields.SKIP_CONFIGURATIONS)', () => {
    expect([...SKIP_CONFIGURATIONS].sort()).toEqual(
      ['Not Applicable', 'Other (Do Not Use)', 'Service-Other', 'Service-SAS', 'Subscription Pack', 'Unassigned']);
    expect(isSkippedConfiguration('Service-SAS')).toBe(true);
    expect(isSkippedConfiguration(null)).toBe(false);
  });

  it('Odoo record fields are the logical columns of config/odoo_columns.yaml', () => {
    expect([...ODOO_RECORD_FIELDS, ...ODOO_COMPONENT_FIELDS].sort()).toEqual(Object.keys(loadOdooColumns()).sort());
    expect(NOT_SET_VALUES.has('Not Set')).toBe(true);
  });

  it('product key = sku, or handle when the SKU is missing or empty', () => {
    expect(productKey({ handle: 'h', sku: 'LP1' })).toBe('LP1');
    expect(productKey({ handle: 'h', sku: null })).toBe('h');
    expect(productKey({ handle: 'h', sku: '' })).toBe('h');
  });
});
