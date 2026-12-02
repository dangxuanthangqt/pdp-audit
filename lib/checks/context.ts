// Builds the three checkers from the rules (loadAllRules) and the catalog-wide data (Python `checks/runner.py`
// build_price_checker, build_peer_index, build_name_index, build_name_checker, build_description_checker).
// The caller reads the catalog-wide data (lib/scan for the app, lib/migrate/python-db-reader for parity) and passes a
// CatalogInput, so lib/checks never queries those tables; the rules come from loadAllRules unless the caller passes them.

import type { OdooProduct } from '@/lib/domain/odoo-product';
import { isSkipConfiguration } from '@/lib/matching/skip-list';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFindall } from '@/lib/py-compat/regex-match';
import { pyRegex } from '@/lib/py-compat/unicode-regex';
import { samePrice } from '@/lib/checks/model';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { priceRulesOf, validRuleSet } from '@/lib/rules/rule-sets';
import { currentSkipConfigurations, skipConfigurationsOf } from '@/lib/rules/skip-configurations';
import type { BundleRules, DescriptionRules, NamingRules, PriceSettings, RecipientAliases, RetailRules } from '@/lib/rules/rule-sets';
import { licenseName } from '@/lib/sources/odoo-fields';
import { DescriptionChecker } from './description';
import { licenseBrandMap } from './naming/license';
import { NameChecker, NameIndex } from './naming';
import { normQuotes } from './naming/name-text';
import { PeerIndex, PriceChecker } from './price';
import { pyTruthy } from '@/lib/py-compat/py-repr';
import { makeSpellChecker, type SpellChecker } from './spelling/py-spellchecker';

/** A `products` row as the index builders read it. Flags as booleans (SQLite 0/1). */
export interface CatalogRow {
  handle: string;
  sku: string | null;
  title: string | null;
  price: number | null;
  variant_count: number | null;
  flash_sale: boolean | null;
  last_seen_at: string | null;
}

export interface CatalogInput {
  /** `odoo_products.data` by SKU, in table order (Python `_odoo_all`: `SELECT sku, data FROM odoo_products`). */
  odoo: ReadonlyMap<string, OdooProduct>;
  /** Every `products` row; the catalog index is the rows with `last_seen_at >= catalogRefreshedAt`. */
  products: Iterable<CatalogRow>;
  /** meta `catalog_refreshed_at`; empty = no catalog index yet (N8 and peer mode report MANUAL). */
  catalogRefreshedAt: string | null;
}

export interface CheckRules {
  retail: RetailRules;
  bundles: BundleRules;
  priceSettings: PriceSettings;
  naming: NamingRules;
  aliases: RecipientAliases;
  /** description_rules.yaml with `old_sku_max` defaulted from settings.yaml (a copy: loaded rules are frozen). */
  description: DescriptionRules;
  /** The configurations not audited (product types with `audited: false`), from the same reading. */
  skipConfigurations: ReadonlySet<string>;
}

/**
 * Everything the checkers read (`load_price_rules`, `load_name_rules`, description_rules + settings), all from ONE
 * reading of the rules (one rules version, even while another process writes them). Throws RuleUnitError when the rules
 * are not valid (the checking jobs refuse to start before that).
 */
export function loadCheckRules(loaded: LoadRulesResult = loadAllRules()): CheckRules {
  const rules = validRuleSet(loaded);
  const [retail, bundles, priceSettings] = priceRulesOf(rules);
  const desc = rules.descriptionRules;
  const description: DescriptionRules = { ...desc, old_sku_max: 'old_sku_max' in desc ? desc.old_sku_max : rules.settings.old_sku_max };
  return { retail, bundles, priceSettings, naming: rules.namingRules, aliases: rules.recipientAliases, description, skipConfigurations: skipConfigurationsOf(loaded) };
}

export interface Checkers {
  price: PriceChecker;
  name: NameChecker;
  desc: DescriptionChecker;
}

/** `odoo.get(r["sku"])` (a row without SKU finds nothing). */
const odooOf = (input: CatalogInput, sku: string | null): OdooProduct | null => (sku === null ? null : (input.odoo.get(sku) ?? null));

function catalogRows(input: CatalogInput): CatalogRow[] {
  const refreshed = input.catalogRefreshedAt;
  return [...input.products].filter((r) => r.last_seen_at !== null && r.last_seen_at >= refreshed!);
}

/** `build_peer_index`: peer groups over every audited single-variant product of the catalog, Flash Sale prices left out. */
export function buildPeerIndex(checker: PriceChecker, input: CatalogInput): PeerIndex {
  if (!input.catalogRefreshedAt) return new PeerIndex({ ready: false });
  const idx = new PeerIndex();
  for (const r of catalogRows(input)) {
    const o = odooOf(input, r.sku);
    if (o === null || r.price === null || (r.variant_count || 1) > 1 || r.flash_sale === true) continue;
    if (isSkipConfiguration(o.product_configuration, checker.skip)) continue;
    if (!samePrice(r.price, o.retail_price)) continue; // flash prices are not in Odoo
    const key = checker.peerKey({ ...r, odoo: o }, o);
    if (key !== null) idx.add(key, r.price);
  }
  return idx;
}

/** `build_name_index`: titles of every product in the catalog index (N8 duplicates). */
export function buildNameIndex(input: CatalogInput, skip: ReadonlySet<string> = currentSkipConfigurations()): NameIndex {
  if (!input.catalogRefreshedAt) return new NameIndex({ ready: false });
  const idx = new NameIndex();
  for (const r of catalogRows(input)) {
    const o = odooOf(input, r.sku);
    if (o !== null && isSkipConfiguration(o.product_configuration, skip)) continue;
    idx.add(r.handle, r.title || '', r.sku, r.price);
  }
  return idx;
}

/** Name sets taken from the whole Odoo export (runner.py set comprehensions, insertion order kept). */
export function odooNameSets(odoo: ReadonlyMap<string, OdooProduct>) {
  const all = [...odoo.values()];
  const active = all.filter((p) => p.shopify_status === 'Active');
  const words = new Set<string>();
  for (const p of all) {
    const n = licenseName(p);
    if (n) for (const w of pyFindall(pyRegex('[A-Za-z]+'), normQuotes(n)) as string[]) words.add(casefold(w));
  }
  return {
    priceLicenseNames: new Set(active.map((p) => p.license_name).filter(pyTruthy) as string[]),
    priceOccasionNames: new Set(active.map((p) => p.occasion).filter(pyTruthy) as string[]),
    nameLicenseNames: new Set(active.map(licenseName).filter((n): n is string => !!n)),
    licenseBrands: licenseBrandMap(all),
    descLicenseWords: words,
  };
}

/** The three checkers for one run, built like Python's runner (one shared spell checker: it is stateless). */
export function buildCheckers(input: CatalogInput, rules: CheckRules = loadCheckRules(), spell: SpellChecker = makeSpellChecker()): Checkers {
  const sets = odooNameSets(input.odoo);
  const lookup = (sku: string): OdooProduct | undefined => input.odoo.get(sku);
  const price = new PriceChecker(rules.retail, rules.bundles, rules.priceSettings, lookup, {
    licenseNames: sets.priceLicenseNames, occasionNames: sets.priceOccasionNames, skipConfigurations: rules.skipConfigurations,
  });
  price.peers = buildPeerIndex(price, input);
  const name = new NameChecker(rules.naming, rules.aliases, {
    index: buildNameIndex(input, rules.skipConfigurations), licenseNames: sets.nameLicenseNames, spell, licenseBrands: sets.licenseBrands,
    skipConfigurations: rules.skipConfigurations,
  });
  const desc = new DescriptionChecker(rules.description, spell, rules.naming.spellcheck_whitelist ?? [], sets.descLicenseWords, rules.skipConfigurations);
  return { price, name, desc };
}
