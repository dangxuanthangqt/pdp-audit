// TEST ORACLE ONLY: builds a standard model from the 9 old rule files as the old loaders return them, so the compiler
// can be checked against today's real rules before the real importer exists (phase 04 writes it, with annotations,
// pattern sets from the YAML anchors and decisions). Kept deliberately plain: every group is `ungrouped`, every `null`
// price is `unknown`, every name keeps its own patterns. Throws on a shape it does not know (or a configuration in two
// Cover/Inside lists), so a new shape in the Python files fails the compile test instead of being silently picked.

import type { BundlePricesFile, ConfigurationRule, LicensePrices as OldPrices, PriceValue } from '@/lib/rules/schemas-price';
import { formatIssue } from '@/lib/rules/rule-issue';
import {
  loadBundlePrices,
  loadCollectionChildren,
  loadDescriptionRules,
  loadNamingRules,
  loadOdooColumns,
  loadRecipientAliases,
  loadRetailPricesFile,
  loadSeasonsConfig,
  loadSettings,
} from '@/lib/rules/rule-sets';
import { parseStandardRuleData } from '@/lib/rules/standard/parse-standard-units';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';

type Obj = Record<string, unknown>;
const BOUQUET_BUNDLE = 'Bouquet & Card Bundle';
const COVER_LISTS = { cover_inside_exempt: 'exempt', cover_inside_old_exempt: 'old_exempt', front_required: 'front', cover_inside_extra: 'required' } as const;

const token = (v: PriceValue | null) => (v === null ? 'unknown' : v);
const amount = (v: number | null) => (v === null ? 'unknown' : v);
/** Keeps absent keys absent. */
const prices = (p: OldPrices): Obj => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, token(v as PriceValue | null)]));
const mapValues = <T>(o: Readonly<Record<string, T>>, f: (v: T) => unknown): Obj => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const sized = (m: ReadonlyMap<number, OldPrices>) => [...m].map(([size, p]) => ({ size, ...prices(p) }));
const opt = (key: string, v: unknown): Obj => (v === undefined ? {} : { [key]: v });

function packsOf(cfg: string, bundle: BundlePricesFile): Obj[] {
  return (bundle.packs ?? [])
    .filter((p) => p.configuration === cfg)
    .map((p) => ({ name: p.name, ...opt('subtype', p.subtype), size: p.size, non_license: amount(p.non_license), license: amount(p.license) }));
}

function price(cfg: string, r: ConfigurationRule, bundle: BundlePricesFile): Obj | undefined {
  const packs = packsOf(cfg, bundle);
  if (packs.length && r.method !== 'pack' && r.method !== 'mode') throw new Error(`${cfg}: packs on method ${r.method}`);
  const packList = packs.length ? { packs } : {};
  switch (r.method) {
    case 'skip':
      return undefined;
    case 'mode':
      return { method: 'peer_mode', ...opt('fixed_by_pack_size', r.fixed_by_pack_size && sized(r.fixed_by_pack_size)), ...packList };
    case 'pack': {
      const cbb = cfg === BOUQUET_BUNDLE ? bundle.card_bouquet_bundles : undefined;
      const bundles = cbb?.map((b) => ({ name: b.name, card: b.card, bouquet: b.bouquet, non_license: amount(b.non_license), license: amount(b.license) }));
      return { method: 'pack', ...packList, ...opt('card_bouquet_bundles', bundles) };
    }
    case 'nesting':
      return { method: 'nesting', allowed: { non_license: [...r.allowed!.non_license], license: amount(r.allowed!.license) } };
    case 'wreath_age':
      return { method: 'wreath_age', variants: mapValues(r.variants!, prices) };
    case undefined:
      if (r.variants) return { method: 'variants', variants: mapValues(r.variants, prices) };
      if (r.by_pack_size) return { method: 'by_pack_size', by_pack_size: sized(r.by_pack_size) };
      if (r.by_variant_keyword) return { method: 'by_variant_keyword', by_variant_keyword: mapValues(r.by_variant_keyword, prices) };
      if (!r.prices) throw new Error(`${cfg}: unknown price shape ${Object.keys(r).join('+')}`);
      return {
        method: 'fixed',
        prices: prices(r.prices),
        ...opt('single_item', r.single_item),
        ...opt('title_variants', r.title_variants?.map((t) => ({ keyword: t.keyword, name: t.name, prices: prices(t.prices) }))),
        ...opt('manual_prices', r.manual_prices && (['non_license', 'license'] as const).flatMap((license) => [...(r.manual_prices![license] ?? [])].map(([p, note]) => ({ license, price: p, note })))),
      };
  }
}

function productTypes(): Obj[] {
  const retail = loadRetailPricesFile().configurations;
  const naming = loadNamingRules().configurations;
  const desc = loadDescriptionRules();
  const bundle = loadBundlePrices();
  if (bundle.card_bouquet_bundles?.length && retail[BOUQUET_BUNDLE]?.method !== 'pack') throw new Error('card & bouquet bundles need a pack product type');
  const names = [...new Set([...Object.keys(retail), ...Object.keys(naming)])];
  return names.map((cfg) => {
    const r = retail[cfg];
    const n = naming[cfg];
    const audited = r?.method !== 'skip';
    if (audited !== (n?.rule !== 'skip')) throw new Error(`${cfg}: skipped in one file only`);
    const name = !n || n.rule === 'skip' ? undefined : n.rule === 'pass_all' ? { rule: 'pass_all', ...opt('note', n.note) } : { patterns: [...n.patterns!], ...opt('note', n.note) };
    const covers = (Object.keys(COVER_LISTS) as (keyof typeof COVER_LISTS)[]).filter((l) => desc[l]?.includes(cfg));
    // One `cover_inside` per product type: a configuration in two lists has an order-dependent meaning today
    // (description.ts checks the lists in a fixed order) and must be settled by hand, not picked here.
    if (covers.length > 1) throw new Error(`${cfg}: in more than one Cover/Inside list (${covers.join(', ')})`);
    const cover = covers[0];
    return {
      configuration: cfg,
      group: audited ? 'ungrouped' : 'not-audited',
      audited,
      ...opt('price', r && price(cfg, r, bundle)),
      ...opt('name', name),
      ...opt('description', cover && { cover_inside: COVER_LISTS[cover] }),
    };
  });
}

function shared(): Obj {
  const retail = loadRetailPricesFile();
  const naming = loadNamingRules();
  const desc = loadDescriptionRules();
  const rec = loadRecipientAliases();
  const { occasions, ...seasonScalars } = loadSeasonsConfig();
  return {
    thresholds: { ...loadSettings(), ...opt('min_paragraph_words', desc.min_paragraph_words) },
    'title-keywords': opt('title_edge_cases', retail.title_edge_cases ?? undefined),
    naming: {
      ...opt('trademarks', naming.trademarks && Object.entries(naming.trademarks).map(([word, form]) => ({ word, form }))),
      ...opt('capitalization_whitelist', naming.capitalization_whitelist),
    },
    spelling: { ...opt('brand_words', naming.spellcheck_whitelist), ...opt('description_words', desc.spell_whitelist) },
    recipients: {
      ...opt('language_prefixes', rec.language_prefixes),
      ...opt('recipients', rec.recipients && Object.entries(rec.recipients).map(([recipient, words]) => ({ recipient, words }))),
    },
    'odoo-columns': { columns: Object.entries(loadOdooColumns()).map(([field, header]) => ({ field, header })) },
    seasons: { ...seasonScalars, occasions: Object.entries(occasions).map(([occasion, c]) => ({ occasion, ...c })) },
    'collection-children': { parents: Object.entries(loadCollectionChildren()).map(([parent, children]) => ({ parent, children })) },
  };
}

/** The standard model of today's real rule files (old loaders, default paths). */
export function standardModelFromLegacyFiles(): StandardRuleData {
  const res = parseStandardRuleData({ productTypes: productTypes(), shared: shared() });
  if ('issues' in res) throw new Error(res.issues.map(formatIssue).join('\n'));
  return res.value;
}
