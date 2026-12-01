// CONFIGURATION_WITHOUT_PROFILE (phase 05): configurations of the Odoo products that no product type covers. The caller
// reads the configurations from the database; the check itself takes a list.
import { describe, expect, it } from 'vitest';
import { configurationsWithoutProfile } from '@/lib/rules/standard/configurations-without-profile';
import { baseData, issueLine } from './validation-base-fixture';

describe('configurationsWithoutProfile', () => {
  it('one warning per new configuration, none for empty values or a known one', () => {
    const got = configurationsWithoutProfile(baseData().productTypes, ['Lovepop Card', null, '', 'Bluey Card', 'Bluey Card', undefined, '™']);
    expect(got.map(issueLine)).toEqual([
      'warning CONFIGURATION_WITHOUT_PROFILE rules › Bluey Card: Odoo products use configuration "Bluey Card", which has no product type: their price and name get NO_REFERENCE',
      'warning CONFIGURATION_WITHOUT_PROFILE rules › ™: Odoo products use configuration "™", which has no product type: their price and name get NO_REFERENCE',
    ]);
  });
});
