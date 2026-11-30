// Port of the module-level setup of tests/test_naming.py: real rule files, the spell checker, prod(), run().
import type { CheckResult } from '@/lib/checks/model';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { loadNameRules } from '@/lib/rules/rule-sets';
import type { NameIndexApi, SpellChecker } from '../../helpers/contracts/checks-contract';
import { portedModule } from '../../helpers/ported-module';

export const [RULES, ALIASES] = loadNameRules();

export const LICENSE_BRANDS: Record<string, string | null> = {
  'Harry Potter': 'Warner Bros', 'Star Wars': 'Star Wars', 'The Mandalorian': 'Star Wars', 'Mickey Mouse': 'Disney',
  'Mickey and Friends': 'Disney', Wicked: null, 'Zorblax Heroes': null, Up: 'Disney', Friends: 'Warner Bros',
  'Monsters, Inc.': 'Disney', "National Lampoon's Christmas Vacation": 'Warner Bros',
};

export const namingModule = () => portedModule('lib/checks/naming/index.ts');

let spell: SpellChecker | undefined;
/** SPELL = make_spell_checker() (built once per file, like the Python module constant). */
export async function SPELL(): Promise<SpellChecker> {
  spell ??= (await portedModule('lib/checks/spelling/py-spellchecker.ts')).makeSpellChecker();
  return spell;
}

export async function newNameIndex(opts?: { ready?: boolean }): Promise<NameIndexApi> {
  const { NameIndex } = await namingModule();
  return new NameIndex(opts);
}

async function checker(index?: NameIndexApi) {
  const { NameChecker, NameIndex } = await namingModule();
  const brands = Object.fromEntries(Object.entries(LICENSE_BRANDS).filter(([, v]) => v)) as Record<string, string>;
  return new NameChecker(RULES, ALIASES, { index: index ?? new NameIndex(), licenseNames: new Set(Object.keys(LICENSE_BRANDS)),
    spell: await SPELL(), licenseBrands: brands });
}

export interface ProdOpts { cfg?: string; sku?: string; recipient?: string | null; license?: string | null; front_end?: string | null; handle?: string }

/** test_naming.prod(title, cfg="Lovepop Card", sku="LP16500", recipient=None, license=None, front_end=None, handle=None). */
export function prod(title: string, o: ProdOpts = {}): CheckProduct & { odoo: OdooProduct | null } {
  const sku = o.sku ?? 'LP16500';
  const odoo: OdooProduct = { sku, product_configuration: o.cfg ?? 'Lovepop Card', recipient: o.recipient ?? null,
    license_name: o.license || 'Not Applicable', front_end_name: o.front_end == null ? title : o.front_end };
  return { handle: o.handle || sku.toLowerCase(), sku, title, odoo };
}

export async function run(p: CheckProduct, index?: NameIndexApi): Promise<Record<string, CheckResult>> {
  return Object.fromEntries((await checker(index)).check(p).map((r) => [r.check_item, r]));
}
